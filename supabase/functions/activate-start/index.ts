// Edge Function: activate-start
// Finds an invited profile by phone_e164, stores a salted hashed 4-digit OTP (10 min TTL),
// and sends it through the WhatsAppProvider adapter. Never logs OTP codes.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  corsHeaders,
  derivePepperedHash,
  jsonResponse,
  MetaCloudWhatsAppProvider,
  normalizeE164Cameroon,
  randomCode4,
  randomSaltHex,
} from '../_shared/common.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);

  const { phone } = (await req.json().catch(() => ({}))) as { phone?: string };
  if (!phone || phone.replace(/\D/g, '').length < 9) {
    return jsonResponse({ error: 'Valid phone number is required.' }, 400);
  }

  const phoneE164 = normalizeE164Cameroon(phone);
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );
  const pepper = Deno.env.get('PIN_PEPPER') ?? '';

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, school_id, status, schools(name)')
    .eq('phone_e164', phoneE164)
    .maybeSingle();

  if (!profile) {
    return jsonResponse({ error: 'Phone number is not registered by your school.' }, 404);
  }

  const code = randomCode4();
  const salt = randomSaltHex();
  const hash = await derivePepperedHash(code, salt, pepper);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  await supabase.from('otp_requests').insert({
    school_id: profile.school_id,
    phone_e164: phoneE164,
    code_hash: `${salt}:${hash}`,
    attempts: 0,
    expires_at: expiresAt,
    channel: 'whatsapp',
  });

  await supabase.from('audit_log').insert({
    school_id: profile.school_id,
    actor_id: profile.id,
    action: 'auth.activate_start',
    table_name: 'otp_requests',
    row_id: phoneE164,
  });

  const wa = new MetaCloudWhatsAppProvider(
    Deno.env.get('WHATSAPP_TOKEN') ?? Deno.env.get('WHATSAPP_CLOUD_TOKEN'),
    Deno.env.get('WHATSAPP_PHONE_ID') ?? Deno.env.get('WHATSAPP_PHONE_NUMBER_ID')
  );
  const schoolName = (profile as { schools?: { name?: string } }).schools?.name || 'School Platform';
  const result = await wa.sendCode(phoneE164, code, schoolName);

  return jsonResponse({
    sent: result.delivered,
    configured: result.configured,
    expiresAt,
  });
});
