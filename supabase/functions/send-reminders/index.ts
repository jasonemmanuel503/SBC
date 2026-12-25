// Supabase Edge Function: send-reminders
// Scheduled / cron WhatsApp reminder dispatcher in EN & FR.
// Templates: installment_due_soon | overdue | payment_received | absence_alert | results_published
// Enforces parent whatsapp_opt_out and per-phone rate limits via public.reminder_logs.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { corsHeaders, jsonResponse } from '../_shared/common.ts';

type TemplateKey =
  | 'installment_due_soon'
  | 'overdue'
  | 'payment_received'
  | 'absence_alert'
  | 'results_published';

const TEMPLATES: Record<TemplateKey, { en: (v: Record<string, string>) => string; fr: (v: Record<string, string>) => string }> = {
  installment_due_soon: {
    en: (v) =>
      `Reminder (${v.school}): Tuition installment "${v.label}" of ${v.amount} for ${v.student} is due on ${v.dueDate}. Pay conveniently via MTN MoMo, Orange Money, or AFG Bank.`,
    fr: (v) =>
      `Rappel (${v.school}) : La tranche « ${v.label} » de ${v.amount} pour ${v.student} arrive à échéance le ${v.dueDate}. Réglez via MTN MoMo, Orange Money ou AFG Bank.`,
  },
  overdue: {
    en: (v) =>
      `Urgent (${v.school}): Tuition balance of ${v.amount} for ${v.student} (${v.label}) is overdue since ${v.dueDate}. Please settle promptly to keep the account in good standing.`,
    fr: (v) =>
      `Urgent (${v.school}) : Le solde de ${v.amount} pour ${v.student} (${v.label}) est en retard depuis le ${v.dueDate}. Merci de régulariser dès que possible.`,
  },
  payment_received: {
    en: (v) =>
      `Payment received (${v.school}): Thank you! ${v.amount} received for ${v.student} (Receipt ${v.receiptNo}). Remaining balance: ${v.balance}.`,
    fr: (v) =>
      `Paiement reçu (${v.school}) : Merci ! ${v.amount} reçus pour ${v.student} (Reçu ${v.receiptNo}). Solde restant : ${v.balance}.`,
  },
  absence_alert: {
    en: (v) =>
      `Attendance notice (${v.school}): ${v.student} was marked absent for ${v.periods} period(s) on ${v.date}. Reply or contact the Discipline Master to justify if needed.`,
    fr: (v) =>
      `Avis d'absence (${v.school}) : ${v.student} a été noté(e) absent(e) pour ${v.periods} période(s) le ${v.date}. Contactez le Censeur/Surveillant pour justifier si nécessaire.`,
  },
  results_published: {
    en: (v) =>
      `Results published (${v.school}): Official results for ${v.student} (${v.term}) are now available in your Parent Portal.`,
    fr: (v) =>
      `Résultats publiés (${v.school}) : Les résultats officiels de ${v.student} (${v.term}) sont désormais disponibles dans votre portail parent.`,
  },
};

const RATE_LIMIT_HOURS: Record<TemplateKey, number> = {
  installment_due_soon: 72,
  overdue: 72,
  payment_received: 0,
  absence_alert: 12,
  results_published: 24,
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const cronSecret = Deno.env.get('REMINDER_CRON_SECRET') ?? '';
  const providedSecret = req.headers.get('x-cron-secret') ?? '';
  if (!cronSecret || providedSecret !== cronSecret) {
    return jsonResponse({ error: 'Unauthorized reminder trigger' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const waToken = Deno.env.get('WHATSAPP_CLOUD_TOKEN') ?? '';
  const waPhoneId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID') ?? '';

  const body = (await req.json().catch(() => null)) as {
    schoolId?: string;
    template?: TemplateKey;
    parentId?: string;
    phone?: string;
    language?: 'en' | 'fr';
    vars?: Record<string, string>;
    referenceKey?: string;
  } | null;

  if (!body?.schoolId || !body.template || !(body.template in TEMPLATES) || !body.phone) {
    return jsonResponse({ error: 'Missing schoolId, template, or phone.' }, 400);
  }

  const admin = createClient(supabaseUrl, serviceKey);

  // Check opt-out and language preference
  let lang: 'en' | 'fr' = body.language === 'fr' ? 'fr' : 'en';
  if (body.parentId) {
    const { data: pref } = await admin
      .from('parent_preferences')
      .select('language, whatsapp_opt_out')
      .eq('parent_id', body.parentId)
      .maybeSingle();

    if (pref?.whatsapp_opt_out) {
      await admin.from('reminder_logs').insert({
        school_id: body.schoolId,
        parent_id: body.parentId,
        phone_e164: body.phone,
        template_key: body.template,
        language: pref.language ?? lang,
        reference_key: body.referenceKey ?? null,
        status: 'skipped_opt_out',
      });
      return jsonResponse({ sent: false, skipped: 'opt_out' });
    }
    if (pref?.language === 'fr' || pref?.language === 'en') {
      lang = pref.language;
    }
  }

  // Enforce rate limit per phone + template
  const limitHours = RATE_LIMIT_HOURS[body.template];
  if (limitHours > 0) {
    const since = new Date(Date.now() - limitHours * 3600_000).toISOString();
    const { count } = await admin
      .from('reminder_logs')
      .select('id', { count: 'exact', head: true })
      .eq('phone_e164', body.phone)
      .eq('template_key', body.template)
      .eq('status', 'sent')
      .gte('sent_at', since);

    if ((count ?? 0) > 0) {
      await admin.from('reminder_logs').insert({
        school_id: body.schoolId,
        parent_id: body.parentId ?? null,
        phone_e164: body.phone,
        template_key: body.template,
        language: lang,
        reference_key: body.referenceKey ?? null,
        status: 'skipped_rate_limit',
      });
      return jsonResponse({ sent: false, skipped: 'rate_limit' });
    }
  }

  const text = TEMPLATES[body.template][lang](body.vars ?? {});
  if (!waToken || !waPhoneId) {
    await admin.from('reminder_logs').insert({
      school_id: body.schoolId,
      parent_id: body.parentId ?? null,
      phone_e164: body.phone,
      template_key: body.template,
      language: lang,
      reference_key: body.referenceKey ?? null,
      status: 'queued',
    });
    return jsonResponse({ sent: false, configured: false, preview: text }, 202);
  }

  const res = await fetch(`https://graph.facebook.com/v21.0/${waPhoneId}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${waToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: body.phone.replace(/\D/g, ''),
      type: 'text',
      text: { body: text },
    }),
  });

  await admin.from('reminder_logs').insert({
    school_id: body.schoolId,
    parent_id: body.parentId ?? null,
    phone_e164: body.phone,
    template_key: body.template,
    language: lang,
    reference_key: body.referenceKey ?? null,
    status: res.ok ? 'sent' : 'failed',
  });

  return jsonResponse({ sent: res.ok, configured: true, status: res.status });
});
