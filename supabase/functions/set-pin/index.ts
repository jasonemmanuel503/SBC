// Edge Function: set-pin
// Requires a recently verified OTP, enforces PIN length by role (4 or 6) & blocks easy PINs,
// creates/updates the Supabase Auth user using PIN + PIN_PEPPER, and activates the profile.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  corsHeaders,
  deriveSupabasePassword,
  jsonResponse,
  normalizeE164Cameroon,
  validatePinStrength,
} from '../_shared/common.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);

  const { phone, pin } = (await req.json().catch(() => ({}))) as { phone?: string; pin?: string };
  if (!phone || !pin) return jsonResponse({ error: 'Phone and PIN are required.' }, 400);

  const phoneE164 = normalizeE164Cameroon(phone);
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );
  const pepper = Deno.env.get('PIN_PEPPER') ?? '';

  const { data: otp } = await supabase
    .from('otp_requests')
    .select('id, verified_at, expires_at')
    .eq('phone_e164', phoneE164)
    .not('verified_at', 'is', null)
    .order('verified_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!otp || new Date(otp.expires_at).getTime() < Date.now()) {
    return jsonResponse({ error: 'Verify your WhatsApp code before setting a PIN.' }, 403);
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, school_id, kind, staff_roles(roles(key))')
    .eq('phone_e164', phoneE164)
    .maybeSingle();

  if (!profile) return jsonResponse({ error: 'Profile not found.' }, 404);

  const roleKeys: string[] =
    ((profile as { staff_roles?: { roles?: { key?: string } }[] }).staff_roles || [])
      .map((r) => r.roles?.key || '')
      .filter(Boolean);
  const isSixDigit =
    profile.kind === 'sponsor' ||
    profile.kind === 'platform' ||
    roleKeys.some((k) => ['principal', 'vp', 'dm', 'adm', 'secretary', 'accountant', 'treasury'].includes(k));
  const pinErr = validatePinStrength(pin, isSixDigit ? 6 : 4);
  if (pinErr) return jsonResponse({ error: pinErr }, 400);

  const password = deriveSupabasePassword(pin, pepper);
  const email = `${phoneE164.replace(/\D/g, '')}@phone.school.local`;

  const { error: updateErr } = await supabase.auth.admin.updateUserById(profile.id, {
    password,
    app_metadata: { school_id: profile.school_id, roles: roleKeys },
  });

  if (updateErr) {
    await supabase.auth.admin.createUser({
      id: profile.id,
      email,
      password,
      email_confirm: true,
      app_metadata: { school_id: profile.school_id, roles: roleKeys },
    });
  }

  await supabase
    .from('profiles')
    .update({ status: 'active', activated_at: new Date().toISOString(), failed_pin_attempts: 0, locked_until: null })
    .eq('id', profile.id);

  await supabase.from('audit_log').insert({
    school_id: profile.school_id,
    actor_id: profile.id,
    action: 'auth.set_pin',
    table_name: 'profiles',
    row_id: profile.id,
  });

  return jsonResponse({ ok: true });
});
