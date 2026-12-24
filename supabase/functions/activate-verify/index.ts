// Edge Function: activate-verify
// Verifies a 4-digit WhatsApp OTP or fallback activation code (max 5 attempts, 10 min TTL).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  corsHeaders,
  derivePepperedHash,
  jsonResponse,
  normalizeE164Cameroon,
} from '../_shared/common.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);

  const { phone, code } = (await req.json().catch(() => ({}))) as { phone?: string; code?: string };
  if (!phone || !code || !/^\d{4}$/.test(code.trim())) {
    return jsonResponse({ error: 'Enter a valid phone number and 4-digit code.' }, 400);
  }

  const phoneE164 = normalizeE164Cameroon(phone);
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );
  const pepper = Deno.env.get('PIN_PEPPER') ?? '';

  const { data: otp } = await supabase
    .from('otp_requests')
    .select('*')
    .eq('phone_e164', phoneE164)
    .is('verified_at', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!otp) return jsonResponse({ error: 'No pending verification code found.' }, 400);
  if (new Date(otp.expires_at).getTime() < Date.now()) {
    return jsonResponse({ error: 'Code expired. Request a new code.' }, 400);
  }
  if (otp.attempts >= 5) {
    return jsonResponse({ error: 'Too many invalid attempts. Request a new code.' }, 429);
  }

  const [salt, storedHash] = String(otp.code_hash).split(':');
  const candidate = await derivePepperedHash(code.trim(), salt || '', pepper);
  const nextAttempts = (otp.attempts || 0) + 1;

  if (candidate !== storedHash) {
    await supabase.from('otp_requests').update({ attempts: nextAttempts }).eq('id', otp.id);
    return jsonResponse({ error: 'Invalid verification code.' }, 400);
  }

  await supabase
    .from('otp_requests')
    .update({ attempts: nextAttempts, verified_at: new Date().toISOString() })
    .eq('id', otp.id);

  return jsonResponse({ verified: true });
});
