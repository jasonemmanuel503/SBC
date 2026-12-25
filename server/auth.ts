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

// Keep signing secret & PIN pepper in process.env with a cryptographically random in-memory fallback.
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const PIN_PEPPER = process.env.PIN_PEPPER || '';
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;

export function validatePinStrength(pin: string, requiredLength: 4 | 6): string | null {
  if (!new RegExp(`^\\d{${requiredLength}}$`).test(pin)) {
    return `PIN must be exactly ${requiredLength} digits.`;
  }
  if (/^(\d)\1+$/.test(pin)) {
    return 'Choose a PIN that does not repeat the same digit.';
  }
  if ('01234567890'.includes(pin) || '09876543210'.includes(pin)) {
    return 'Avoid sequential PINs such as 1234.';
  }
  if (['1212', '2000', '1122', '0101', '123123', '112233'].includes(pin)) {
    return 'This PIN is too common. Choose another PIN.';
  }
  return null;
}

export function hashSecret(value: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const peppered = PIN_PEPPER ? `${value}:${PIN_PEPPER}` : value;
  const hash = crypto.scryptSync(peppered, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifySecret(value: string, salt: string, storedHash: string): boolean {
  const peppered = PIN_PEPPER ? `${value}:${PIN_PEPPER}` : value;
  const candidate = crypto.scryptSync(peppered, salt, 64);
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

export type PortalKey = 'teacher' | 'admin' | 'parent' | 'sponsor' | 'platform';

export const PORTAL_DISPLAY_NAMES: Record<PortalKey, string> = {
  teacher: 'Teacher portal',
  admin: 'Administration portal',
  parent: 'Parent & fees portal',
  sponsor: 'Sponsors portal',
  platform: 'Platform Owner portal',
};

export const PORTAL_ALLOWED_ROLES: Record<PortalKey, ServerRoleKey[]> = {
  teacher: ['teacher'],
  admin: ['principal', 'vp', 'dm', 'adm', 'secretary', 'accountant'],
  parent: ['parent'],
  sponsor: ['sponsor', 'treasury', 'platform', 'principal'],
  platform: ['platform'],
};

export function isRoleAllowedInPortal(primaryRole: ServerRoleKey, portal: PortalKey): boolean {
  return PORTAL_ALLOWED_ROLES[portal].includes(primaryRole);
}

export function getDefaultPortalForRole(primaryRole: ServerRoleKey): PortalKey {
  if (primaryRole === 'parent') return 'parent';
  if (primaryRole === 'sponsor' || primaryRole === 'treasury') return 'sponsor';
  if (primaryRole === 'platform') return 'platform';
  if (primaryRole === 'teacher') return 'teacher';
  return 'admin';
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

// Track failed login attempts per phone (5 tries -> 15-minute lockout)
interface LoginLockState {
  attempts: number;
  lockedUntil: number | null;
}

const loginLockouts = new Map<string, LoginLockState>();
const authAuditTrail: { actorId: string; action: string; target: string; at: string }[] = [];

export function logAuthEvent(actorId: string, action: string, target: string): void {
  authAuditTrail.push({ actorId, action, target, at: new Date().toISOString() });
  if (authAuditTrail.length > 1000) authAuditTrail.splice(0, authAuditTrail.length - 1000);
}

export function getLoginLockRemainingMs(phoneDigits: string): number {
  const st = loginLockouts.get(phoneDigits);
  if (!st || !st.lockedUntil) return 0;
  const remaining = st.lockedUntil - Date.now();
  if (remaining <= 0) {
    loginLockouts.delete(phoneDigits);
    return 0;
  }
  return remaining;
}

export function recordFailedLogin(phoneDigits: string): { locked: boolean; attempts: number } {
  const current = loginLockouts.get(phoneDigits) ?? { attempts: 0, lockedUntil: null };
  const next = current.attempts + 1;
  if (next >= MAX_FAILED_LOGIN_ATTEMPTS) {
    loginLockouts.set(phoneDigits, { attempts: next, lockedUntil: Date.now() + LOCKOUT_DURATION_MS });
    logAuthEvent('system', 'auth.lockout', phoneDigits);
    return { locked: true, attempts: next };
  }
  loginLockouts.set(phoneDigits, { attempts: next, lockedUntil: null });
  return { locked: false, attempts: next };
}

export function clearFailedLogins(phoneDigits: string): void {
  loginLockouts.delete(phoneDigits);
}

export function issueActivationCode(
  actorId: string,
  targetPhone: string
): { code: string; expiresAt: number } {
  const digits = normalizeDigits(targetPhone);
  const code = String(crypto.randomInt(1000, 10000));
  const { salt, hash } = hashSecret(code);
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
  otpChallenges.set(digits, {
    phoneDigits: digits,
    salt,
    codeHash: hash,
    expiresAt,
    attempts: 0,
    verified: false,
  });
  logAuthEvent(actorId, 'auth.issue_activation_code', digits);
  return { code, expiresAt };
}

export function updatePinAfterOtp(phone: string, newPin: string): { ok: boolean; error?: string } {
  const digits = normalizeDigits(phone);
  const challenge = otpChallenges.get(digits);
  if (!challenge || !challenge.verified || Date.now() > challenge.expiresAt) {
    return { ok: false, error: 'Verify your WhatsApp code before setting a new PIN.' };
  }
  const user = userDirectory.find((u) => u.phoneDigits === digits);
  if (!user) return { ok: false, error: 'Phone number is not registered by your school.' };
  const requiresSixDigits = user.roles.some((r) =>
    ['principal', 'vp', 'dm', 'adm', 'secretary', 'accountant', 'sponsor', 'treasury', 'platform'].includes(r)
  );
  const pinErr = validatePinStrength(newPin, requiresSixDigits ? 6 : 4);
  if (pinErr) return { ok: false, error: pinErr };
  const { salt, hash } = hashSecret(newPin);
  user.salt = salt;
  user.pinHash = hash;
  otpChallenges.delete(digits);
  clearFailedLogins(digits);
  logAuthEvent(user.userId, 'auth.set_pin', user.code);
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
