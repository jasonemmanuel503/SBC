import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import {
  clearFailedLogins,
  getDefaultPortalForRole,
  getLoginLockRemainingMs,
  isRoleAllowedInPortal,
  issueActivationCode,
  issueOtpChallenge,
  logAuthEvent,
  normalizeDigits,
  PORTAL_DISPLAY_NAMES,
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
  buildPaymentReceiptPdfBuffer,
  buildReportCardPdfBuffer,
  type ExcelExportPayload,
  type PdfPaymentReceiptPayload,
  type PdfTermReportPayload,
} from './server/exports.ts';
import {
  getIntegrationStatus,
  getPaymentProvider,
  initiatePaymentProvider,
  markWebhookProcessed,
  sendWhatsAppCode,
  sendWhatsAppTemplate,
  verifyWebhookSignature,
  type ReminderTemplateKey,
} from './server/integrations.ts';
import {
  calculateSmsSegments,
  getSmsStatus,
  sendBulkSms,
  type SmsProviderKey,
} from './server/sms.ts';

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
  {
    reference: string;
    provider: string;
    amount: number;
    status: 'pending' | 'confirmed' | 'failed';
    studentId: string;
    parentId?: string;
    phone?: string;
    configured: boolean;
    updatedAt: string;
    reconciledBy?: string;
  }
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
    const sig =
      (req.headers['x-webhook-signature'] as string | undefined) ||
      (req.headers['x-signature'] as string | undefined);

    const adapter =
      provider === 'futura_pay' ||
      provider === 'mtn_momo' ||
      provider === 'orange_money' ||
      provider === 'afg_bank'
        ? getPaymentProvider(provider)
        : null;

    const secret =
      provider === 'futura_pay'
        ? process.env.FUTURA_PAY_WEBHOOK_SECRET
        : provider === 'mtn_momo'
        ? process.env.MOMO_WEBHOOK_SECRET
        : provider === 'orange_money'
        ? process.env.ORANGE_MONEY_WEBHOOK_SECRET
        : provider === 'afg_bank'
        ? process.env.AFG_BANK_WEBHOOK_SECRET
        : undefined;

    const verified = adapter
      ? adapter.verifyWebhook(rawBody, sig)
      : verifyWebhookSignature(rawBody, sig, secret);

    if (!verified) {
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
          existing.status =
            parsed.status === 'SUCCESSFUL' ||
            parsed.status === 'succeeded' ||
            parsed.status === 'paid'
              ? 'confirmed'
              : 'failed';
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
  portal: z.enum(['teacher', 'admin', 'parent', 'sponsor', 'platform']).optional(),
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
  if (parsed.data.portal && !isRoleAllowedInPortal(user.primaryRole, parsed.data.portal)) {
    const targetPortal = getDefaultPortalForRole(user.primaryRole);
    res.status(403).json({
      error: `Access blocked: this account cannot sign in to the ${PORTAL_DISPLAY_NAMES[parsed.data.portal]}. Please use the ${PORTAL_DISPLAY_NAMES[targetPortal]}.`,
    });
    return;
  }
  clearFailedLogins(digits);
  logAuthEvent(user.userId, 'auth.login', `${user.code}:${parsed.data.portal ?? 'direct'}`);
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

app.post(
  '/api/exports/receipt-pdf',
  requireAuth,
  requireRole(['parent', 'accountant', 'secretary', 'principal', 'treasury']),
  async (req, res) => {
    try {
      const body = req.body as PdfPaymentReceiptPayload;
      if (!body || !body.receiptNo || !body.studentName || !body.school || typeof body.amount !== 'number') {
        res.status(400).json({ error: 'Invalid receipt PDF payload.' });
        return;
      }
      const pdfBuffer = await buildPaymentReceiptPdfBuffer(body);
      const safeRef = body.receiptNo.replace(/[^a-zA-Z0-9-_]/g, '');
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="receipt-${safeRef || 'fee'}.pdf"`
      );
      res.send(pdfBuffer);
    } catch {
      res.status(500).json({ error: 'Unable to generate PDF receipt.' });
    }
  }
);

// ---- Payment Provider Initiation, Reconciliation & Status ----
const paymentInitSchema = z.object({
  provider: z.enum(['futura_pay', 'mtn_momo', 'orange_money', 'afg_bank']),
  amount: z.number().finite().min(1000).max(5_000_000),
  phone: z.string().min(6).max(32),
  studentId: z.string().min(1).max(64),
  parentId: z.string().max(64).optional(),
  installmentId: z.string().max(64).optional(),
});

app.post(
  '/api/payments/initiate',
  requireAuth,
  requireRole(['parent', 'accountant', 'principal']),
  async (req: AuthedRequest, res) => {
    const parsed = paymentInitSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter a valid payment amount (min 1,000 FCFA) and phone number.' });
      return;
    }
    const prefix =
      parsed.data.provider === 'futura_pay'
        ? 'FP'
        : parsed.data.provider === 'orange_money'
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
      // Always track pending intent server-side (never marked paid by client).
      if (result.status === 'pending' || !result.configured) {
        paymentIntents.set(reference, {
          reference,
          provider: parsed.data.provider,
          amount: parsed.data.amount,
          status: 'pending',
          studentId: parsed.data.studentId,
          parentId: parsed.data.parentId || req.auth?.sub,
          phone: parsed.data.phone,
          configured: result.configured,
          updatedAt: new Date().toISOString(),
        });
      }
      res.status(result.configured ? 200 : 202).json(result);
    } catch {
      res.status(502).json({ error: 'Payment provider request failed. Please try again.' });
    }
  }
);

app.get(
  '/api/payments/pending',
  requireAuth,
  requireRole(['accountant', 'principal', 'treasury']),
  (_req, res) => {
    const items = [...paymentIntents.values()].filter((i) => i.status === 'pending');
    res.json({ items });
  }
);

const reconcileSchema = z.object({
  reference: z.string().min(3).max(80),
  status: z.enum(['confirmed', 'failed']),
});

app.post(
  '/api/payments/reconcile',
  requireAuth,
  requireRole(['accountant', 'principal', 'treasury']),
  (req: AuthedRequest, res) => {
    const parsed = reconcileSchema.safeParse(req.body);
    if (!parsed.success || !req.auth) {
      res.status(400).json({ error: 'Provide a valid payment reference and target status.' });
      return;
    }
    const item = paymentIntents.get(parsed.data.reference);
    if (item) {
      if (item.status !== 'pending') {
        res.status(409).json({ error: `Payment is already ${item.status}.` });
        return;
      }
      item.status = parsed.data.status;
      item.updatedAt = new Date().toISOString();
      item.reconciledBy = req.auth.fullName;
    }
    logAuthEvent(req.auth.sub, `payment.reconcile.${parsed.data.status}`, parsed.data.reference);
    res.json({
      ok: true,
      reference: parsed.data.reference,
      status: parsed.data.status,
      reconciledBy: req.auth.fullName,
    });
  }
);

// ---- WhatsApp Reminder Preview / Dispatch Route ----
const reminderSchema = z.object({
  template: z.enum([
    'installment_due_soon',
    'overdue',
    'payment_received',
    'absence_alert',
    'results_published',
  ]),
  phone: z.string().min(6).max(32),
  language: z.enum(['en', 'fr']),
  optOut: z.boolean().optional(),
  vars: z.record(z.string(), z.string()).optional(),
});

app.post(
  '/api/reminders/send',
  requireAuth,
  requireRole(['accountant', 'principal', 'vp', 'dm']),
  async (req, res) => {
    const parsed = reminderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid reminder request.' });
      return;
    }
    try {
      const result = await sendWhatsAppTemplate({
        template: parsed.data.template as ReminderTemplateKey,
        phone: parsed.data.phone,
        language: parsed.data.language,
        optOut: parsed.data.optOut,
        vars: parsed.data.vars ?? {},
      });
      res.status(result.configured ? 200 : 202).json(result);
    } catch {
      res.status(502).json({ error: 'Failed to dispatch WhatsApp reminder.' });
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

// ---- School Announcements & Offline Cameroon SMS Broadcast Routes ----
interface ServerAnnouncement {
  id: string;
  schoolId: string;
  title: string;
  body: string;
  audience: 'all' | 'staff' | 'parents' | 'class';
  classId?: string;
  language: 'en' | 'fr' | 'bilingual';
  channels: Array<'in_app' | 'sms'>;
  smsProvider: SmsProviderKey | null;
  smsStatus: 'sent' | 'partial' | 'queued_offline' | 'in_app_only' | 'failed';
  smsSegments: number;
  recipientCount: number;
  authorId: string;
  authorName: string;
  createdAt: string;
}

const announcementsLedger: ServerAnnouncement[] = [];

app.get('/api/announcements/sms-status', requireAuth, (_req, res) => {
  res.json(getSmsStatus());
});

app.get('/api/announcements', requireAuth, (req: AuthedRequest, res) => {
  if (!req.auth) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const role = req.auth.activeRole;
  const isAdmin =
    role === 'principal' ||
    role === 'vp' ||
    role === 'dm' ||
    role === 'adm' ||
    role === 'secretary';
  const items = announcementsLedger.filter((a) => {
    if (a.schoolId !== req.auth!.schoolId) return false;
    if (isAdmin) return true;
    if (role === 'teacher') return a.audience === 'all' || a.audience === 'staff' || a.audience === 'class';
    if (role === 'parent') return a.audience === 'all' || a.audience === 'parents' || a.audience === 'class';
    return a.audience === 'all';
  });
  res.json({ items });
});

const announcementBroadcastSchema = z.object({
  title: z.string().trim().min(2).max(160),
  body: z.string().trim().min(2).max(1600),
  audience: z.enum(['all', 'staff', 'parents', 'class']),
  classId: z.string().max(64).optional(),
  language: z.enum(['en', 'fr', 'bilingual']),
  channels: z.array(z.enum(['in_app', 'sms'])).min(1),
  provider: z.enum(['nexah', 'mboasms', 'africas_talking']).optional(),
  recipients: z.array(z.string().min(6).max(32)).max(2000).optional(),
});

app.post(
  '/api/announcements/broadcast',
  requireAuth,
  requireRole(['principal', 'vp', 'dm', 'adm', 'secretary']),
  async (req: AuthedRequest, res) => {
    const parsed = announcementBroadcastSchema.safeParse(req.body);
    if (!parsed.success || !req.auth) {
      res.status(400).json({ error: 'Complete the announcement title, message, and audience.' });
      return;
    }

    const { title, body, audience, classId, language, channels, provider, recipients } = parsed.data;
    const smsText = `${title}: ${body}`;
    const seg = calculateSmsSegments(smsText);
    const wantsSms = channels.includes('sms');

    let smsStatus: ServerAnnouncement['smsStatus'] = 'in_app_only';
    let smsProvider: SmsProviderKey | null = null;
    let smsMessage = 'Announcement published in-app.';
    let deliveredCount = 0;
    let failedCount = 0;

    if (wantsSms) {
      const smsRes = await sendBulkSms({
        recipients: recipients ?? [],
        message: smsText,
        provider,
      });
      smsStatus = smsRes.status;
      smsProvider = smsRes.provider;
      smsMessage = smsRes.message;
      deliveredCount = smsRes.deliveredCount;
      failedCount = smsRes.failedCount;
    }

    const entry: ServerAnnouncement = {
      id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      schoolId: req.auth.schoolId,
      title,
      body,
      audience,
      classId: audience === 'class' ? classId : undefined,
      language,
      channels,
      smsProvider,
      smsStatus,
      smsSegments: seg.segments,
      recipientCount: (recipients ?? []).length,
      authorId: req.auth.sub,
      authorName: req.auth.fullName,
      createdAt: new Date().toISOString(),
    };
    announcementsLedger.unshift(entry);
    if (announcementsLedger.length > 500) announcementsLedger.length = 500;

    logAuthEvent(req.auth.sub, 'announcement.broadcast', `${audience}:${smsStatus}`);

    res.status(smsStatus === 'sent' || smsStatus === 'in_app_only' ? 200 : 202).json({
      announcement: entry,
      sms: {
        encoding: seg.encoding,
        segments: seg.segments,
        status: smsStatus,
        provider: smsProvider,
        deliveredCount,
        failedCount,
        message: smsMessage,
      },
    });
  }
);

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
