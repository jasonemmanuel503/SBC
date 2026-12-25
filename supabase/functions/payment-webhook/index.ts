// Supabase Edge Function: payment-webhook
// Verifies HMAC-SHA256 signature on raw body, enforces idempotency via apply_webhook_payment_event RPC.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { corsHeaders, jsonResponse } from '../_shared/common.ts';

async function verifyHmacSha256(rawBody: string, signature: string | null, secret: string | undefined): Promise<boolean> {
  if (!secret || !signature) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(rawBody));
  const expected = Array.from(new Uint8Array(mac))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const provided = signature.replace(/^sha256=/, '').trim().toLowerCase();
  if (expected.length !== provided.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ provided.charCodeAt(i);
  }
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const url = new URL(req.url);
  const provider = (url.searchParams.get('provider') ?? 'futura_pay').toLowerCase();
  const secretMap: Record<string, string | undefined> = {
    futura_pay: Deno.env.get('FUTURA_PAY_WEBHOOK_SECRET'),
    mtn_momo: Deno.env.get('MOMO_WEBHOOK_SECRET'),
    orange_money: Deno.env.get('ORANGE_MONEY_WEBHOOK_SECRET'),
    afg_bank: Deno.env.get('AFG_BANK_WEBHOOK_SECRET'),
  };

  const rawBody = await req.text();
  const signature = req.headers.get('x-webhook-signature') ?? req.headers.get('x-signature');
  const valid = await verifyHmacSha256(rawBody, signature, secretMap[provider]);
  if (!valid) {
    return jsonResponse({ error: 'Invalid or unconfigured webhook signature' }, 401);
  }

  const payload = JSON.parse(rawBody) as {
    eventId?: string;
    reference?: string;
    status?: string;
  };
  const reference = String(payload.reference ?? '');
  const eventId = String(payload.eventId ?? `${provider}:${reference}`);
  const statusRaw = String(payload.status ?? '').toLowerCase();
  const targetStatus =
    statusRaw === 'successful' || statusRaw === 'succeeded' || statusRaw === 'paid'
      ? 'succeeded'
      : 'failed';

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !serviceKey) {
    return jsonResponse({ error: 'Server database credentials missing' }, 500);
  }

  const admin = createClient(supabaseUrl, serviceKey);
  const { data, error } = await admin.rpc('apply_webhook_payment_event', {
    p_provider: provider,
    p_event_id: eventId,
    p_reference: reference,
    p_status: targetStatus,
    p_payload: payload,
  });

  if (error) {
    return jsonResponse({ error: error.message }, 500);
  }
  return jsonResponse(data ?? { ok: true });
});
