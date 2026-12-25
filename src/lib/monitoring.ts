// Minimal privacy-friendly error monitoring (Sentry-compatible envelope hook) & analytics.
// Never sends phone numbers, PINs, OTP codes, or auth tokens.

const SENTRY_DSN = (import.meta.env.VITE_SENTRY_DSN as string | undefined) || '';

function scrubPii(input: string): string {
  return input
    // Redact Cameroon phone numbers / long digit strings
    .replace(/\+?237[\s-]?\d[\d\s-]{7,}/g, '[PHONE]')
    .replace(/\b\d{9,}\b/g, '[NUM]')
    // Redact Bearer tokens
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [TOKEN]')
    // Redact explicit pin/code query params
    .replace(/(pin|otp|code|token)=[^&\s]+/gi, '$1=[REDACTED]');
}

interface ParsedDsn {
  endpoint: string;
  key: string;
}

function parseSentryDsn(dsn: string): ParsedDsn | null {
  try {
    const u = new URL(dsn);
    const projectId = u.pathname.replace(/^\//, '');
    if (!u.username || !projectId) return null;
    return {
      endpoint: `${u.protocol}//${u.host}/api/${projectId}/envelope/`,
      key: u.username,
    };
  } catch {
    return null;
  }
}

const parsedDsn = SENTRY_DSN ? parseSentryDsn(SENTRY_DSN) : null;
let initialized = false;

export function captureError(error: unknown, context?: Record<string, unknown>): void {
  const errObj = error instanceof Error ? error : new Error(String(error));
  const safeMessage = scrubPii(errObj.message || 'Unknown error');
  const safeStack = errObj.stack ? scrubPii(errObj.stack).slice(0, 4000) : '';

  if (import.meta.env.DEV) {
    console.error('[Monitor]', safeMessage, context ?? '');
  }

  if (!parsedDsn || (typeof navigator !== 'undefined' && !navigator.onLine)) return;

  try {
    const header = JSON.stringify({ sent_at: new Date().toISOString() });
    const itemHeader = JSON.stringify({ type: 'event' });
    const payload = JSON.stringify({
      level: 'error',
      platform: 'javascript',
      environment: import.meta.env.MODE,
      message: safeMessage,
      extra: {
        stack: safeStack,
        route: typeof window !== 'undefined' ? window.location.pathname : '',
        ...(context ? { context: scrubPii(JSON.stringify(context)).slice(0, 1000) } : {}),
      },
      timestamp: Date.now() / 1000,
    });
    const body = `${header}\n${itemHeader}\n${payload}`;
    void fetch(`${parsedDsn.endpoint}?sentry_key=${encodeURIComponent(parsedDsn.key)}&sentry_version=7`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Monitoring must never break the application
  }
}

const ROUTE_COUNTS_KEY = 'sbc_anon_route_metrics';

/** Cookie-free, device-local aggregate page counter for performance tuning (no user IDs). */
export function recordRouteView(pathname: string): void {
  try {
    const bucket = pathname.replace(/\/[a-zA-Z0-9-]{8,}/g, '/:id');
    const raw = localStorage.getItem(ROUTE_COUNTS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    map[bucket] = (map[bucket] || 0) + 1;
    localStorage.setItem(ROUTE_COUNTS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage limits
  }
}

export function initMonitoring(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  window.addEventListener('error', (event) => {
    captureError(event.error || event.message);
  });
  window.addEventListener('unhandledrejection', (event) => {
    captureError(event.reason);
  });
}
