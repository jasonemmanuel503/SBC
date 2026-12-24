// Edge Function: reset-pin & generate-activation-code
// Allows Principal or Platform Owner to reset a staff PIN and issue a hashed one-time fallback code.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  corsHeaders,
  derivePepperedHash,
  jsonResponse,
  randomCode4,
  randomSaltHex,
} from '../_shared/common.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);

  const authHeader = req.headers.get('Authorization') ?? '';
  const { targetProfileId } = (await req.json().catch(() => ({}))) as { targetProfileId?: string };
  if (!targetProfileId) return jsonResponse({ error: 'targetProfileId is required.' }, 400);

  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: callerData } = await userClient.auth.getUser();
  if (!callerData.user) return jsonResponse({ error: 'Authentication required.' }, 401);

  const roles: string[] = (callerData.user.app_metadata?.roles as string[] | undefined) ?? [];
  if (!roles.includes('principal') && !roles.includes('platform')) {
    return jsonResponse({ error: 'Only the Principal or Platform Owner can reset PINs.' }, 403);
  }

  const serviceClient = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
  const pepper = Deno.env.get('PIN_PEPPER') ?? '';

  const { data: target } = await serviceClient
    .from('profiles')
    .select('id, school_id, phone_e164')
    .eq('id', targetProfileId)
    .maybeSingle();

  if (!target) return jsonResponse({ error: 'User not found.' }, 404);
  if (!roles.includes('platform') && target.school_id !== callerData.user.app_metadata?.school_id) {
    return jsonResponse({ error: 'Cross-school reset denied.' }, 403);
  }

  // Invalidate old PIN by rotating auth password to an unguessable temporary secret
  const tempLock = `${randomSaltHex()}${randomSaltHex()}`;
  await serviceClient.auth.admin.updateUserById(target.id, { password: tempLock });

  const oneTimeCode = randomCode4();
  const salt = randomSaltHex();
  const codeHash = `${salt}:${await derivePepperedHash(oneTimeCode, salt, pepper)}`;
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  await serviceClient.from('activation_codes').insert({
    school_id: target.school_id,
    profile_id: target.id,
    code_hash: codeHash,
    expires_at: expiresAt,
    created_by: callerData.user.id,
  });

  await serviceClient.from('otp_requests').insert({
    school_id: target.school_id,
    phone_e164: target.phone_e164,
    code_hash: codeHash,
    attempts: 0,
    expires_at: expiresAt,
    channel: 'fallback_code',
  });

  await serviceClient.from('profiles').update({ status: 'invited', failed_pin_attempts: 0, locked_until: null }).eq('id', target.id);
  await serviceClient.from('audit_log').insert({
    school_id: target.school_id,
    actor_id: callerData.user.id,
    action: 'auth.reset_pin',
    table_name: 'profiles',
    row_id: target.id,
  });

  return jsonResponse({ ok: true, oneTimeCode, expiresAt });
});
