import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export type ServerRoleKey =
  | 'principal'
  | 'vp'
  | 'dm'
  | 'adm'
  | 'secretary'
  | 'accountant'
  | 'teacher'
  | 'sponsor'
  | 'treasury'
  | 'parent'
  | 'platform';

export interface ServerUserRecord {
  userId: string;
  fullName: string;
  phone: string;
  phoneDigits: string;
  code: string;
  roles: ServerRoleKey[];
  primaryRole: ServerRoleKey;
  initials: string;
  schoolId: string;
  salt: string;
  pinHash: string;
}

export interface SessionClaims {
  sub: string;
  schoolId: string;
  fullName: string;
  phone: string;
  code: string;
  roles: ServerRoleKey[];
  activeRole: ServerRoleKey;
  initials: string;
  exp: number;
}

// Keep signing secret in process.env with a cryptographically random in-memory fallback.
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

export function hashSecret(value: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(value, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifySecret(value: string, salt: string, storedHash: string): boolean {
  const candidate = crypto.scryptSync(value, salt, 64);
  const target = Buffer.from(storedHash, 'hex');
  if (candidate.length !== target.length) return false;
  return crypto.timingSafeEqual(candidate, target);
}

export function normalizeDigits(phone: string): string {
  const raw = phone.replace(/\D/g, '');
  if (raw.startsWith('237') && raw.length >= 12) return raw.slice(-9);
  return raw;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

export function signToken(claims: Omit<SessionClaims, 'exp'>): string {
  const payload: SessionClaims = { ...claims, exp: Date.now() + TOKEN_TTL_MS };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest();
  return `${encoded}.${base64UrlEncode(sig)}`;
}

export function verifyToken(token: string): SessionClaims | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expected = base64UrlEncode(
    crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest()
  );
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(base64UrlDecode(encoded)) as SessionClaims;
    if (!parsed.exp || Date.now() > parsed.exp || !parsed.sub) return null;
    return parsed;
  } catch {
    return null;
  }
}

function makeSeedUser(
  userId: string,
  fullName: string,
  phone: string,
  code: string,
  primaryRole: ServerRoleKey,
  roles: ServerRoleKey[],
  initials: string,
  pin: string,
  schoolId = 'sch-sbc'
): ServerUserRecord {
  const { salt, hash } = hashSecret(pin);
  return {
    userId,
    fullName,
    phone,
    phoneDigits: normalizeDigits(phone),
    code,
    roles,
    primaryRole,
    initials,
    schoolId,
    salt,
    pinHash: hash,
  };
}

// In-memory user directory with scrypt-hashed PINs (never plaintext in responses or logs).
export const userDirectory: ServerUserRecord[] = [
  makeSeedUser('st-01', 'Tabe Michael', '+237 6 70 12 34 56', 'SBC-ST-0001', 'teacher', ['teacher'], 'TM', process.env.SEED_TEACHER_PIN || '2468'),
  makeSeedUser('st-00', 'Dr. Ngassa Paul', '+237 6 77 10 20 30', 'SBC-ST-0000', 'principal', ['principal', 'vp', 'teacher'], 'NP', process.env.SEED_PRINCIPAL_PIN || '482910'),
  makeSeedUser('st-02', 'Mrs. Ngu Beatrice', '+237 6 71 22 33 44', 'SBC-ST-0002', 'vp', ['vp', 'teacher'], 'NB', process.env.SEED_VP_PIN || '519283'),
  makeSeedUser('st-03', 'Mr. Eko Samuel', '+237 6 72 44 55 66', 'SBC-ST-0003', 'dm', ['dm', 'teacher'], 'ES', process.env.SEED_DM_PIN || '637192'),
  makeSeedUser('st-04', 'Ms. Fon Clarisse', '+237 6 73 55 66 77', 'SBC-ST-0004', 'secretary', ['secretary', 'teacher'], 'FC', process.env.SEED_SECRETARY_PIN || '748201'),
  makeSeedUser('st-05', 'Mr. Bate Richard', '+237 6 74 66 77 88', 'SBC-ST-0005', 'accountant', ['accountant', 'teacher'], 'BR', process.env.SEED_ACCOUNTANT_PIN || '859312'),
  makeSeedUser('sp-01', 'Mme. Amadou Amina', '+237 6 99 11 22 33', 'SBC-SP-0001', 'sponsor', ['sponsor'], 'AA', process.env.SEED_SPONSOR_PIN || '391827'),
  makeSeedUser('sp-02', 'Alhaji Bello Usman', '+237 6 99 44 55 66', 'SBC-SP-0002', 'treasury', ['treasury', 'sponsor'], 'BU', process.env.SEED_TREASURY_PIN || '492817'),
  makeSeedUser('pa-01', 'Mme. Lawan Fatima', '+237 6 75 88 99 00', 'SBC-PA-0001', 'parent', ['parent'], 'LF', process.env.SEED_PARENT_PIN || '5739'),
  makeSeedUser('pl-01', 'Platform Admin', '+237 6 90 00 00 01', 'PLT-0001', 'platform', ['platform'], 'PA', process.env.SEED_PLATFORM_PIN || '918273', 'platform'),
];

export interface AuthedRequest extends Request {
  auth?: SessionClaims;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice(7).trim();
  const claims = verifyToken(token);
  if (!claims) {
    res.status(401).json({ error: 'Invalid or expired session' });
    return;
  }
  req.auth = claims;
  next();
}

export function requireRole(allowed: ServerRoleKey[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const ok =
      allowed.includes(req.auth.activeRole) ||
      req.auth.roles.some((r) => allowed.includes(r));
    if (!ok) {
      res.status(403).json({ error: 'Insufficient permissions for this action' });
      return;
    }
    next();
  };
}

// Track OTP activation challenges hashed in memory with short TTL and attempt limit.
interface OtpChallenge {
  phoneDigits: string;
  salt: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
  verified: boolean;
}

const otpChallenges = new Map<string, OtpChallenge>();

export function issueOtpChallenge(phone: string): { code: string; expiresAt: number } {
  const digits = normalizeDigits(phone);
  const code = String(crypto.randomInt(1000, 10000));
  const { salt, hash } = hashSecret(code);
  const expiresAt = Date.now() + 10 * 60 * 1000;
  otpChallenges.set(digits, { phoneDigits: digits, salt, codeHash: hash, expiresAt, attempts: 0, verified: false });
  return { code, expiresAt };
}

export function verifyOtpChallenge(phone: string, code: string): { ok: boolean; error?: string } {
  const digits = normalizeDigits(phone);
  const challenge = otpChallenges.get(digits);
  if (!challenge) return { ok: false, error: 'No pending code found for this number.' };
  if (Date.now() > challenge.expiresAt) {
    otpChallenges.delete(digits);
    return { ok: false, error: 'Verification code expired. Request a new code.' };
  }
  challenge.attempts += 1;
  if (challenge.attempts > 5) {
    otpChallenges.delete(digits);
    return { ok: false, error: 'Too many invalid attempts. Request a new code.' };
  }
  const ok = verifySecret(code, challenge.salt, challenge.codeHash);
  if (!ok) return { ok: false, error: 'Invalid verification code.' };
  challenge.verified = true;
  return { ok: true };
}

export function updatePinAfterOtp(phone: string, newPin: string): { ok: boolean; error?: string } {
  const digits = normalizeDigits(phone);
  const challenge = otpChallenges.get(digits);
  if (!challenge || !challenge.verified || Date.now() > challenge.expiresAt) {
    return { ok: false, error: 'Verify your WhatsApp code before setting a new PIN.' };
  }
  const user = userDirectory.find((u) => u.phoneDigits === digits);
  if (!user) return { ok: false, error: 'Phone number is not registered by your school.' };
  const { salt, hash } = hashSecret(newPin);
  user.salt = salt;
  user.pinHash = hash;
  otpChallenges.delete(digits);
  return { ok: true };
}

export function sanitizeUserForClient(user: ServerUserRecord) {
  return {
    userId: user.userId,
    fullName: user.fullName,
    phone: user.phone,
    code: user.code,
    roles: user.roles,
    activeRole: user.primaryRole,
    activeSection: 'secondary' as const,
    initials: user.initials,
    schoolId: user.schoolId,
  };
}
