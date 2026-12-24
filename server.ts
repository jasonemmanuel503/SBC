import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import {
  clearFailedLogins,
  getLoginLockRemainingMs,
  issueActivationCode,
  issueOtpChallenge,
  logAuthEvent,
  normalizeDigits,
  recordFailedLogin,
  requireAuth,
  requireRole,
  sanitizeUserForClient,
  signToken,
  updatePinAfterOtp,
  userDirectory,
  verifyOtpChallenge,
  verifySecret,
  type AuthedRequest,
} from './server/auth.ts';
import { generateLessonPrep } from './server/ai.ts';
import {
  buildExcelWorkbookBuffer,
  buildReportCardPdfBuffer,
  type ExcelExportPayload,
  type PdfTermReportPayload,
} from './server/exports.ts';
import {
  getIntegrationStatus,
  initiatePaymentProvider,
  markWebhookProcessed,
  sendWhatsAppCode,
  verifyWebhookSignature,
} from './server/integrations.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Lightweight in-memory sync ledger (replaced by Supabase when SUPABASE_URL + key are set).
interface SyncLedgerItem {
  id: string;
  entityType: string;
  entityId: string;
  action: 'upsert' | 'delete';
  payload: unknown;
  updatedBy: string;
  schoolId: string;
  receivedAt: string;
}

const syncLedger: SyncLedgerItem[] = [];
const paymentIntents = new Map<
  string,
  { reference: string; provider: string; amount: number; status: string; studentId: string; updatedAt: string }
>();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Keep raw body on payment webhooks for exact HMAC-SHA256 signature verification.
app.post(
  '/api/payments/webhook/:provider',
  express.raw({ type: 'application/json', limit: '512kb' }),
  (req: Request, res: Response) => {
    const provider = String(req.params.provider || '').toLowerCase();
    const rawBody = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : '';
    const secret =
      provider === 'mtn_momo'
        ? process.env.MOMO_WEBHOOK_SECRET
        : provider === 'orange_money'
        ? process.env.ORANGE_MONEY_WEBHOOK_SECRET
        : provider === 'afg_bank'
        ? process.env.AFG_BANK_WEBHOOK_SECRET
        : undefined;

    const sig =
      (req.headers['x-webhook-signature'] as string | undefined) ||
      (req.headers['x-signature'] as string | undefined);

    if (!verifyWebhookSignature(rawBody, sig, secret)) {
      res.status(401).json({ error: 'Invalid or unconfigured webhook signature' });
      return;
    }

    try {
      const parsed = JSON.parse(rawBody) as { eventId?: string; reference?: string; status?: string };
      const eventId = String(parsed.eventId || `${provider}-${parsed.reference || ''}`);
      if (!markWebhookProcessed(eventId)) {
        res.status(200).json({ ok: true, duplicate: true });
        return;
      }
      if (parsed.reference) {
        const existing = paymentIntents.get(parsed.reference);
        if (existing) {
          existing.status = parsed.status === 'SUCCESSFUL' || parsed.status === 'paid' ? 'confirmed' : 'failed';
          existing.updatedAt = new Date().toISOString();
        }
      }
      res.status(200).json({ ok: true });
    } catch {
      res.status(400).json({ error: 'Malformed webhook payload' });
    }
  }
);

app.use(express.json({ limit: '2mb' }));

// Health endpoint (non-sensitive)
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Integration readiness flags (booleans only — never exposes secret values)
app.get('/api/integrations/status', requireAuth, (_req, res) => {
  res.json(getIntegrationStatus());
});

// ---- Authentication & PIN Hashing Routes ----
const loginSchema = z.object({
  phone: z.string().min(6).max(32),
  pin: z.string().regex(/^\d{4,6}$/),
});

app.post('/api/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid phone number and 4–6 digit PIN.' });
    return;
  }
  const digits = normalizeDigits(parsed.data.phone);
  const lockMs = getLoginLockRemainingMs(digits);
  if (lockMs > 0) {
    const mins = Math.max(1, Math.ceil(lockMs / 60000));
    res.status(423).json({
      error: `Account temporarily locked after 5 failed attempts. Try again in ${mins} minute(s).`,
    });
    return;
  }
  const user = userDirectory.find((u) => u.phoneDigits === digits);
  if (!user || !verifySecret(parsed.data.pin, user.salt, user.pinHash)) {
    const failure = recordFailedLogin(digits);
    res.status(failure.locked ? 423 : 401).json({
      error: failure.locked
        ? 'Account locked for 15 minutes after 5 failed attempts.'
        : 'Invalid phone number or PIN.',
    });
    return;
  }
  clearFailedLogins(digits);
  logAuthEvent(user.userId, 'auth.login', user.code);
  const session = sanitizeUserForClient(user);
  const token = signToken({
    sub: user.userId,
    schoolId: user.schoolId,
    fullName: user.fullName,
    phone: user.phone,
    code: user.code,
    roles: user.roles,
    activeRole: user.primaryRole,
    initials: user.initials,
  });
  res.json({ token, session });
});

// Audited one-time fallback activation code for Principal / Platform Owner when WhatsApp is unavailable.
app.post(
  '/api/auth/activation-code',
  requireAuth,
  requireRole(['principal', 'platform']),
  (req: AuthedRequest, res) => {
    const schema = z.object({ phone: z.string().min(6).max(32) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success || !req.auth) {
      res.status(400).json({ error: 'Valid phone number is required.' });
      return;
    }
    const issued = issueActivationCode(req.auth.sub, parsed.data.phone);
    res.json({ ok: true, code: issued.code, expiresAt: issued.expiresAt });
  }
);

// Public (no-login) QR verification endpoint for issued report cards.
const verifiedReportsIndex = new Map<
  string,
  {
    reportNo: string;
    studentName: string;
    studentMatricule: string;
    className: string;
    schoolName: string;
    schoolAbbr: string;
    academicYear: string;
    term: number;
    termAvg: number;
    overallRemark: string;
    issuedDate: string;
  }
>([
  [
    'SBC-RC-T1-26-0001',
    {
      reportNo: 'SBC-RC-T1-26-0001',
      studentName: 'Bello Aisha',
      studentMatricule: 'SBC-26-0001',
      className: 'Form 4 Science',
      schoolName: 'Savannah Bilingual College',
      schoolAbbr: 'SBC',
      academicYear: '2026-2027',
      term: 1,
      termAvg: 14.31,
      overallRemark: 'Good',
      issuedDate: '2026-12-18',
    },
  ],
]);

app.get('/api/public/verify/:reportNo', (req, res) => {
  const clean = String(req.params.reportNo || '').trim().toUpperCase();
  if (!/^[A-Z0-9-]{6,40}$/.test(clean)) {
    res.status(400).json({ valid: false, error: 'Invalid report number format.' });
    return;
  }
  const found = verifiedReportsIndex.get(clean);
  if (!found) {
    res.status(404).json({ valid: false, error: 'No verified report card matches this report number.' });
    return;
  }
  res.json({ valid: true, ...found });
});

app.post('/api/auth/switch-role', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({ role: z.string().min(2).max(20) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success || !req.auth) {
    res.status(400).json({ error: 'Invalid role request.' });
    return;
  }
  const targetRole = parsed.data.role as (typeof req.auth.roles)[number];
  if (!req.auth.roles.includes(targetRole)) {
    res.status(403).json({ error: 'Role not assigned to your account.' });
    return;
  }
  const token = signToken({
    sub: req.auth.sub,
    schoolId: req.auth.schoolId,
    fullName: req.auth.fullName,
    phone: req.auth.phone,
    code: req.auth.code,
    roles: req.auth.roles,
    activeRole: targetRole,
    initials: req.auth.initials,
  });
  res.json({ token, activeRole: targetRole });
});

// ---- WhatsApp OTP Activation Flow ----
app.post('/api/whatsapp/send-code', async (req, res) => {
  const schema = z.object({ phone: z.string().min(6).max(32) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid phone number is required.' });
    return;
  }
  const { code, expiresAt } = issueOtpChallenge(parsed.data.phone);
  try {
    const wa = await sendWhatsAppCode(parsed.data.phone, code);
    res.json({
      sent: wa.delivered,
      configured: wa.configured,
      expiresAt,
      message: wa.message,
      // Only expose demoCode when WhatsApp Business API is not configured yet.
      ...(wa.configured ? {} : { demoCode: code }),
    });
  } catch {
    res.status(502).json({ error: 'Failed to reach WhatsApp messaging service.' });
  }
});

app.post('/api/auth/verify-otp', (req, res) => {
  const schema = z.object({
    phone: z.string().min(6).max(32),
    code: z.string().regex(/^\d{4}$/),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid 4-digit code.' });
    return;
  }
  const result = verifyOtpChallenge(parsed.data.phone, parsed.data.code);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ verified: true });
});

app.post('/api/auth/set-pin', (req, res) => {
  const schema = z.object({
    phone: z.string().min(6).max(32),
    pin: z.string().regex(/^\d{4,6}$/),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'PIN must be 4 to 6 digits.' });
    return;
  }
  const result = updatePinAfterOtp(parsed.data.phone, parsed.data.pin);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ ok: true });
});

// ---- Server-Side Gemini AI Lesson Prep ----
const lessonPrepSchema = z.object({
  section: z.enum(['secondary', 'primary', 'nursery']),
  className: z.string().min(1).max(80),
  subject: z.string().min(1).max(80),
  topic: z.string().min(2).max(160),
  durationPeriods: z.number().int().min(1).max(6),
  language: z.enum(['en', 'fr']),
  competencyFocus: z.string().max(240).optional(),
  notes: z.string().max(600).optional(),
});

app.post(
  '/api/ai/lesson-prep',
  requireAuth,
  requireRole(['teacher', 'vp', 'principal']),
  async (req, res) => {
    const parsed = lessonPrepSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete the lesson topic, subject, and class.' });
      return;
    }
    try {
      const plan = await generateLessonPrep(parsed.data);
      res.json({ plan });
    } catch (err) {
      const statusCode = (err as { statusCode?: number; status?: number }).statusCode ||
        (err as { status?: number }).status ||
        500;
      const rawMsg = err instanceof Error ? err.message : 'Unable to generate lesson plan.';
      if (statusCode === 403 || statusCode === 400 || rawMsg.includes('API_KEY_INVALID')) {
        res.status(statusCode).json({
          error: 'Check your Gemini API key in Settings > Secrets and try again.',
        });
        return;
      }
      if (statusCode === 429) {
        res.status(429).json({
          error: 'AI quota limit reached. Please wait briefly or review your key in Settings > Secrets.',
        });
        return;
      }
      res.status(statusCode >= 400 && statusCode < 600 ? statusCode : 500).json({
        error: rawMsg,
      });
    }
  }
);

// ---- Server-Side PDF & Excel Exports ----
app.post(
  '/api/exports/report-card-pdf',
  requireAuth,
  requireRole(['principal', 'vp', 'dm', 'secretary', 'parent', 'teacher']),
  async (req, res) => {
    try {
      const body = req.body as PdfTermReportPayload;
      if (!body || !body.studentName || !body.school || !Array.isArray(body.groups)) {
        res.status(400).json({ error: 'Invalid report card payload.' });
        return;
      }
      const pdfBuffer = await buildReportCardPdfBuffer(body);
      const safeName = body.studentMatricule.replace(/[^a-zA-Z0-9-_]/g, '');
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="report-card-${safeName || 'student'}-${body.mode}.pdf"`
      );
      res.send(pdfBuffer);
    } catch {
      res.status(500).json({ error: 'Unable to generate PDF report card.' });
    }
  }
);

app.post(
  '/api/exports/excel',
  requireAuth,
  requireRole(['principal', 'vp', 'dm', 'adm', 'secretary', 'accountant', 'sponsor', 'treasury']),
  async (req, res) => {
    try {
      const body = req.body as ExcelExportPayload;
      if (!body || !body.title || !Array.isArray(body.columns) || !Array.isArray(body.rows)) {
        res.status(400).json({ error: 'Invalid Excel export payload.' });
        return;
      }
      const buffer = await buildExcelWorkbookBuffer(body);
      const safeSlug = body.sheetType.replace(/[^a-zA-Z0-9-_]/g, '') || 'export';
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader('Content-Disposition', `attachment; filename="sbc-${safeSlug}.xlsx"`);
      res.send(buffer);
    } catch {
      res.status(500).json({ error: 'Unable to generate Excel workbook.' });
    }
  }
);

// ---- Payment Provider Initiation & Status ----
const paymentInitSchema = z.object({
  provider: z.enum(['mtn_momo', 'orange_money', 'afg_bank']),
  amount: z.number().finite().min(1000).max(5_000_000),
  phone: z.string().min(6).max(32),
  studentId: z.string().min(1).max(64),
  installmentId: z.string().max(64).optional(),
});

app.post(
  '/api/payments/initiate',
  requireAuth,
  requireRole(['parent', 'accountant', 'principal']),
  async (req, res) => {
    const parsed = paymentInitSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid payment amount (min 1,000 FCFA) and phone number.' });
      return;
    }
    const prefix =
      parsed.data.provider === 'orange_money'
        ? 'OM'
        : parsed.data.provider === 'afg_bank'
        ? 'AFG'
        : 'MOMO';
    const reference = `${prefix}-${Date.now().toString().slice(-8)}`;
    try {
      const result = await initiatePaymentProvider({
        ...parsed.data,
        reference,
      });
      if (result.configured && result.status === 'pending') {
        paymentIntents.set(reference, {
          reference,
          provider: parsed.data.provider,
          amount: parsed.data.amount,
          status: 'pending',
          studentId: parsed.data.studentId,
          updatedAt: new Date().toISOString(),
        });
      }
      res.status(result.configured ? 200 : 202).json(result);
    } catch {
      res.status(502).json({ error: 'Payment provider request failed. Please try again.' });
    }
  }
);

app.get('/api/payments/status/:reference', requireAuth, (req, res) => {
  const item = paymentIntents.get(String(req.params.reference));
  if (!item) {
    res.status(404).json({ error: 'Payment reference not found.' });
    return;
  }
  res.json(item);
});

// ---- Offline Sync Batch Receiver (last-write-wins with conflict return) ----
const syncLatestState = new Map<
  string,
  { updatedAt: string; payload: unknown; updatedBy: string }
>();

const syncBatchSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().min(1).max(120),
        entityType: z.string().min(1).max(60),
        entityId: z.string().min(1).max(120),
        action: z.enum(['upsert', 'delete']),
        clientUpdatedAt: z.string().max(64).optional(),
        payload: z.unknown(),
      })
    )
    .max(200),
});

app.post('/api/sync', requireAuth, (req: AuthedRequest, res) => {
  const parsed = syncBatchSchema.safeParse(req.body);
  if (!parsed.success || !req.auth) {
    res.status(400).json({ error: 'Invalid sync batch.' });
    return;
  }
  const serverTime = new Date().toISOString();
  const acceptedIds: string[] = [];
  const conflicts: Array<{
    id: string;
    entityType: string;
    entityId: string;
    localUpdatedAt: string;
    serverUpdatedAt: string;
    localPayload: unknown;
    serverPayload: unknown;
  }> = [];

  for (const item of parsed.data.items) {
    const key = `${req.auth.schoolId}:${item.entityType}:${item.entityId}`;
    const incomingAt = item.clientUpdatedAt || serverTime;
    const incomingMs = Date.parse(incomingAt);
    const existing = syncLatestState.get(key);

    if (
      existing &&
      !Number.isNaN(incomingMs) &&
      Date.parse(existing.updatedAt) > incomingMs &&
      existing.updatedBy !== req.auth.sub
    ) {
      // Newer write from another user already won — surface conflict without silently dropping local edit
      conflicts.push({
        id: item.id,
        entityType: item.entityType,
        entityId: item.entityId,
        localUpdatedAt: incomingAt,
        serverUpdatedAt: existing.updatedAt,
        localPayload: item.payload,
        serverPayload: existing.payload,
      });
      continue;
    }

    const effectiveAt = Number.isNaN(incomingMs) ? serverTime : incomingAt;
    syncLatestState.set(key, {
      updatedAt: effectiveAt,
      payload: item.payload,
      updatedBy: req.auth.sub,
    });
    syncLedger.push({
      id: item.id,
      entityType: item.entityType,
      entityId: item.entityId,
      action: item.action,
      payload: item.payload,
      updatedBy: req.auth.sub,
      schoolId: req.auth.schoolId,
      receivedAt: serverTime,
    });
    acceptedIds.push(item.id);
  }
  if (syncLedger.length > 5000) {
    syncLedger.splice(0, syncLedger.length - 5000);
  }
  res.json({ acceptedIds, conflicts, serverTime });
});

// Mount Vite in dev, static dist in production
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Savannah School Platform server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
