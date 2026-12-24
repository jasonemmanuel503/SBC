// Shared helpers for Supabase Edge Functions (Deno runtime)
// Uses PIN_PEPPER from environment secrets and never logs OTP codes or PINs.

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export function normalizeE164Cameroon(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('237') && digits.length >= 12) return `+${digits.slice(0, 12)}`;
  if (digits.length === 9) return `+237${digits}`;
  return `+${digits}`;
}

export function validatePinStrength(pin: string, requiredLength: 4 | 6): string | null {
  if (!new RegExp(`^\\d{${requiredLength}}$`).test(pin)) {
    return `PIN must be exactly ${requiredLength} digits.`;
  }
  if (/^(\d)\1+$/.test(pin)) {
    return 'Choose a PIN that does not repeat the same digit.';
  }
  const ascending = '01234567890';
  const descending = '09876543210';
  if (ascending.includes(pin) || descending.includes(pin)) {
    return 'Choose a less predictable PIN (avoid sequences like 1234).';
  }
  const weakList = ['1212', '2000', '1122', '0101', '123123', '112233'];
  if (weakList.includes(pin)) {
    return 'This PIN is too common. Choose another PIN.';
  }
  return null;
}

/** Derives a slow peppered credential using PBKDF2-HMAC-SHA256 (Web Crypto API). */
export async function derivePepperedHash(value: string, saltHex: string, pepper: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(`${value}:${pepper}`),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: enc.encode(saltHex),
      iterations: 120_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function randomCode4(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(1000 + (buf[0] % 9000));
}

export function randomSaltHex(): string {
  const buf = new Uint8Array(16);
  crypto.getRandomValues(buf);
  return Array.from(buf)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface WhatsAppProvider {
  sendCode(phoneE164: string, code: string, schoolName: string): Promise<{ delivered: boolean; configured: boolean }>;
}

export class MetaCloudWhatsAppProvider implements WhatsAppProvider {
  constructor(private token?: string, private phoneId?: string) {}

  async sendCode(phoneE164: string, code: string, schoolName: string): Promise<{ delivered: boolean; configured: boolean }> {
    if (!this.token || !this.phoneId) {
      return { delivered: false, configured: false };
    }
    const res = await fetch(`https://graph.facebook.com/v20.0/${this.phoneId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: phoneE164.replace(/\D/g, ''),
        type: 'text',
        text: {
          body: `*${code}* is your verification code for ${schoolName}. For your security, do not share this code. It expires in 10 minutes.`,
        },
      }),
    });
    return { delivered: res.ok, configured: true };
  }
}

export function deriveSupabasePassword(pin: string, pepper: string): string {
  if (!pepper) {
    throw new Error('PIN_PEPPER secret is not configured');
  }
  return `${pin}.${pepper}`;
}
