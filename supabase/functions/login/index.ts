// Edge Function: login
// Signs in using phone_e164 + PIN + PIN_PEPPER with 5-attempt / 15-minute lockout and audit logging.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  corsHeaders,
  deriveSupabasePassword,
  jsonResponse,
  normalizeE164Cameroon,
} from '../_shared/common.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);

  const { phone, pin } = (await req.json().catch(() => ({}))) as { phone?: string; pin?: string };
  if (!phone || !pin || !/^\d{4,6}$/.test(pin)) {
    return jsonResponse({ error: 'Enter a valid phone number and 4–6 digit PIN.' }, 400);
  }

  const phoneE164 = normalizeE164Cameroon(phone);
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceClient = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
  const anonClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY') ?? '');
  const pepper = Deno.env.get('PIN_PEPPER') ?? '';

  const { data: profile } = await serviceClient
    .from('profiles')
    .select('id, school_id, full_name, display_id, status, failed_pin_attempts, locked_until')
    .eq('phone_e164', phoneE164)
    .maybeSingle();

  if (!profile) return jsonResponse({ error: 'Invalid phone number or PIN.' }, 401);

  if (profile.locked_until && new Date(profile.locked_until).getTime() > Date.now()) {
    return jsonResponse({ error: 'Account locked after 5 failed attempts. Try again in 15 minutes.' }, 423);
  }

  const email = `${phoneE164.replace(/\D/g, '')}@phone.school.local`;
  const { data: authData, error } = await anonClient.auth.signInWithPassword({
    email,
    password: deriveSupabasePassword(pin, pepper),
  });

  if (error || !authData.session) {
    const nextTries = (profile.failed_pin_attempts || 0) + 1;
    const lockedUntil = nextTries >= 5 ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null;
    await serviceClient
      .from('profiles')
      .update({ failed_pin_attempts: nextTries, locked_until: lockedUntil })
      .eq('id', profile.id);
    return jsonResponse({ error: lockedUntil ? 'Too many wrong tries. Account locked for 15 minutes.' : 'Invalid phone number or PIN.' }, lockedUntil ? 423 : 401);
  }

  await serviceClient
    .from('profiles')
    .update({ failed_pin_attempts: 0, locked_until: null })
    .eq('id', profile.id);

  await serviceClient.from('audit_log').insert({
    school_id: profile.school_id,
    actor_id: profile.id,
    action: 'auth.login',
    table_name: 'profiles',
    row_id: profile.id,
  });

  return jsonResponse({ session: authData.session, profile });
});
