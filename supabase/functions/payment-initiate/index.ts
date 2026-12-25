// Supabase Edge Function: payment-initiate
// Creates a pending payment record and calls the selected provider (Futura Pay / MTN MoMo / Orange Money / AFG Bank).
// Rule: The client NEVER marks a payment as paid.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { corsHeaders, jsonResponse, normalizeE164Cameroon } from '../_shared/common.ts';

type ProviderKey = 'futura_pay' | 'mtn_momo' | 'orange_money' | 'afg_bank';

function isSafeHttpsUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    return !(
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === '169.254.169.254' ||
      h.startsWith('10.') ||
      h.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(h)
    );
  } catch {
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const authHeader = req.headers.get('Authorization') ?? '';

  if (!supabaseUrl || !serviceKey || !authHeader) {
    return jsonResponse({ error: 'Authentication required' }, 401);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: authData, error: authErr } = await userClient.auth.getUser();
  if (authErr || !authData.user) {
    return jsonResponse({ error: 'Invalid session token' }, 401);
  }

  const body = (await req.json().catch(() => null)) as {
    provider?: ProviderKey;
    studentId?: string;
    amount?: number;
    phone?: string;
  } | null;

  const provider = body?.provider;
  const amount = Math.round(Number(body?.amount ?? 0));
  const studentId = String(body?.studentId ?? '');
  const phone = normalizeE164Cameroon(String(body?.phone ?? ''));

  if (
    !provider ||
    !['futura_pay', 'mtn_momo', 'orange_money', 'afg_bank'].includes(provider) ||
    !studentId ||
    amount < 1000 ||
    amount > 5_000_000
  ) {
    return jsonResponse({ error: 'Provide a valid provider, student, phone, and amount (min 1,000 FCFA).' }, 400);
  }

  const admin = createClient(supabaseUrl, serviceKey);

  // Verify student & caller access (linked parent or authorised staff in same school)
  const { data: profile } = await admin
    .from('profiles')
    .select('id, school_id, kind')
    .eq('id', authData.user.id)
    .single();
  if (!profile) {
    return jsonResponse({ error: 'Profile not found' }, 403);
  }

  const { data: student } = await admin
    .from('students')
    .select('id, school_id')
    .eq('id', studentId)
    .eq('school_id', profile.school_id)
    .single();
  if (!student) {
    return jsonResponse({ error: 'Student not found in your school' }, 404);
  }

  let payerParentId: string | null = null;
  if (profile.kind === 'parent') {
    const { data: parentRow } = await admin
      .from('parents')
      .select('id')
      .eq('profile_id', profile.id)
      .single();
    if (!parentRow) return jsonResponse({ error: 'Parent record not found' }, 403);
    const { data: link } = await admin
      .from('student_parents')
      .select('id')
      .eq('student_id', student.id)
      .eq('parent_id', parentRow.id)
      .single();
    if (!link) return jsonResponse({ error: 'You may only pay fees for your linked children.' }, 403);
    payerParentId = parentRow.id;
  }

  const prefix =
    provider === 'futura_pay'
      ? 'FP'
      : provider === 'orange_money'
      ? 'OM'
      : provider === 'afg_bank'
      ? 'AFG'
      : 'MOMO';
  const reference = `${prefix}-${Date.now().toString().slice(-8)}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`;

  const { data: pendingRow, error: insertErr } = await admin
    .from('payments')
    .insert({
      school_id: profile.school_id,
      student_id: student.id,
      payer_parent_id: payerParentId,
      amount,
      method: provider,
      provider_ref: reference,
      status: 'pending',
    })
    .select('id, provider_ref, status')
    .single();

  if (insertErr) {
    return jsonResponse({ error: 'Unable to create pending payment intent.' }, 500);
  }

  // Check provider readiness & call configured endpoint
  if (provider === 'futura_pay') {
    const url = Deno.env.get('FUTURA_PAY_API_URL') ?? '';
    const key = Deno.env.get('FUTURA_PAY_API_KEY') ?? '';
    if (!url || !key || !isSafeHttpsUrl(url)) {
      return jsonResponse({
        configured: false,
        status: 'pending',
        reference,
        paymentId: pendingRow.id,
        message: 'Futura Pay credentials are not yet configured. Payment recorded as pending for reconciliation.',
      }, 202);
    }
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference, amount, currency: 'XAF', phone, studentId }),
    });
    const out = (await res.json().catch(() => ({}))) as { checkout_url?: string; checkoutUrl?: string };
    return jsonResponse({
      configured: true,
      status: res.ok ? 'pending' : 'failed',
      reference,
      paymentId: pendingRow.id,
      checkoutUrl: out.checkout_url ?? out.checkoutUrl,
      message: res.ok ? 'Futura Pay prompt created. Confirm on your mobile wallet.' : `Provider returned HTTP ${res.status}.`,
    });
  }

  return jsonResponse({
    configured: false,
    status: 'pending',
    reference,
    paymentId: pendingRow.id,
    message: `Provider ${provider} credentials are not yet configured. Payment stays pending until webhook or accountant reconciliation.`,
  }, 202);
});
