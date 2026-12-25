import crypto from 'node:crypto';
import { getSmsStatus } from './sms.ts';

export interface IntegrationStatus {
  supabase: boolean;
  futuraPay: boolean;
  mtnMomo: boolean;
  orangeMoney: boolean;
  afgBank: boolean;
  whatsapp: boolean;
  smsGateway: boolean;
  gemini: boolean;
}

// Returns strictly non-secret configuration booleans for UI readiness display.
export function getIntegrationStatus(): IntegrationStatus {
  return {
    supabase: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
    futuraPay: Boolean(process.env.FUTURA_PAY_API_URL && process.env.FUTURA_PAY_API_KEY),
    mtnMomo: Boolean(
      process.env.MOMO_API_USER &&
        process.env.MOMO_API_KEY &&
        process.env.MOMO_SUBSCRIPTION_KEY
    ),
    orangeMoney: Boolean(
      process.env.ORANGE_MONEY_CLIENT_ID &&
        process.env.ORANGE_MONEY_CLIENT_SECRET &&
        process.env.ORANGE_MONEY_MERCHANT_KEY
    ),
    afgBank: Boolean(process.env.AFG_BANK_API_URL && process.env.AFG_BANK_API_KEY),
    whatsapp: Boolean(
      process.env.WHATSAPP_CLOUD_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
    ),
    smsGateway: getSmsStatus().configured,
    gemini: Boolean(process.env.GEMINI_API_KEY),
  };
}

export type PaymentProviderKey = 'futura_pay' | 'mtn_momo' | 'orange_money' | 'afg_bank';

export interface PaymentInitiateInput {
  provider: PaymentProviderKey;
  amount: number;
  phone: string;
  studentId: string;
  installmentId?: string;
  reference: string;
}

export interface PaymentInitiateResult {
  configured: boolean;
  status: 'pending' | 'not_configured' | 'failed';
  reference: string;
  provider: PaymentProviderKey;
  message: string;
  checkoutUrl?: string;
}

export interface PaymentProviderStatusResult {
  reference: string;
  provider: PaymentProviderKey;
  status: 'pending' | 'succeeded' | 'failed' | 'unknown';
  configured: boolean;
}

export interface PaymentProvider {
  readonly key: PaymentProviderKey;
  createCharge(input: PaymentInitiateInput): Promise<PaymentInitiateResult>;
  verifyWebhook(rawBody: string, signature: string | undefined): boolean;
  getStatus(reference: string): Promise<PaymentProviderStatusResult>;
}

function normalizeCmMsisdn(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('237')) return digits;
  if (digits.length === 9) return `237${digits}`;
  return digits;
}

// Restrict outbound AFG Bank URL to HTTPS and disallow loopback/private addresses.
function isSafeHttpsUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    if (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === '169.254.169.254' ||
      h.startsWith('10.') ||
      h.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(h)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function initiatePaymentProvider(
  input: PaymentInitiateInput
): Promise<PaymentInitiateResult> {
  const status = getIntegrationStatus();

  if (input.provider === 'futura_pay') {
    if (!status.futuraPay) {
      return {
        configured: false,
        status: 'not_configured',
        reference: input.reference,
        provider: input.provider,
        message: 'Futura Pay API credentials are not yet configured. Payment stays pending until webhook or accountant reconciliation.',
      };
    }
    const fpUrl = process.env.FUTURA_PAY_API_URL || '';
    if (!isSafeHttpsUrl(fpUrl)) {
      return {
        configured: false,
        status: 'failed',
        reference: input.reference,
        provider: input.provider,
        message: 'FUTURA_PAY_API_URL must be a valid public HTTPS endpoint.',
      };
    }
    const fpRes = await fetch(fpUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.FUTURA_PAY_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        reference: input.reference,
        amount: Math.round(input.amount),
        currency: 'XAF',
        phone: normalizeCmMsisdn(input.phone),
        studentId: input.studentId,
        callbackUrl: `${process.env.APP_URL || ''}/api/payments/webhook/futura_pay`,
      }),
    });
    const fpJson = (await fpRes.json().catch(() => ({}))) as {
      checkout_url?: string;
      checkoutUrl?: string;
    };
    return {
      configured: true,
      status: fpRes.ok ? 'pending' : 'failed',
      reference: input.reference,
      provider: input.provider,
      checkoutUrl: fpJson.checkout_url || fpJson.checkoutUrl,
      message: fpRes.ok
        ? 'Futura Pay checkout prompt created for MTN MoMo / Orange Money.'
        : `Futura Pay request returned HTTP ${fpRes.status}.`,
    };
  }

  if (input.provider === 'mtn_momo') {
    if (!status.mtnMomo) {
      return {
        configured: false,
        status: 'not_configured',
        reference: input.reference,
        provider: input.provider,
        message: 'MTN MoMo API credentials are not yet configured in Settings > Secrets.',
      };
    }
    const env = process.env.MOMO_ENV === 'production' ? 'mtncameroon' : 'sandbox';
    const baseUrl =
      env === 'sandbox'
        ? 'https://sandbox.momodeveloper.mtn.com'
        : 'https://proxy.momoapi.mtn.com';
    const basic = Buffer.from(
      `${process.env.MOMO_API_USER}:${process.env.MOMO_API_KEY}`
    ).toString('base64');

    const tokenRes = await fetch(`${baseUrl}/collection/token/`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Ocp-Apim-Subscription-Key': process.env.MOMO_SUBSCRIPTION_KEY || '',
      },
    });
    if (!tokenRes.ok) {
      return {
        configured: true,
        status: 'failed',
        reference: input.reference,
        provider: input.provider,
        message: `MTN MoMo authentication returned HTTP ${tokenRes.status}.`,
      };
    }
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    const reqRes = await fetch(`${baseUrl}/collection/v1_0/requesttopay`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenJson.access_token || ''}`,
        'X-Reference-Id': crypto.randomUUID(),
        'X-Target-Environment': env,
        'Ocp-Apim-Subscription-Key': process.env.MOMO_SUBSCRIPTION_KEY || '',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: String(Math.round(input.amount)),
        currency: env === 'sandbox' ? 'EUR' : 'XAF',
        externalId: input.reference,
        payer: { partyIdType: 'MSISDN', partyId: normalizeCmMsisdn(input.phone) },
        payerMessage: `School fees ${input.reference}`,
        payeeNote: `Student ${input.studentId}`,
      }),
    });
    return {
      configured: true,
      status: reqRes.status === 202 || reqRes.ok ? 'pending' : 'failed',
      reference: input.reference,
      provider: input.provider,
      message:
        reqRes.status === 202 || reqRes.ok
          ? 'MTN MoMo payment prompt sent to parent phone.'
          : `MTN MoMo request failed with HTTP ${reqRes.status}.`,
    };
  }

  if (input.provider === 'orange_money') {
    if (!status.orangeMoney) {
      return {
        configured: false,
        status: 'not_configured',
        reference: input.reference,
        provider: input.provider,
        message: 'Orange Money API credentials are not yet configured in Settings > Secrets.',
      };
    }
    const basic = Buffer.from(
      `${process.env.ORANGE_MONEY_CLIENT_ID}:${process.env.ORANGE_MONEY_CLIENT_SECRET}`
    ).toString('base64');
    const tokenRes = await fetch('https://api.orange.com/oauth/v3/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    });
    if (!tokenRes.ok) {
      return {
        configured: true,
        status: 'failed',
        reference: input.reference,
        provider: input.provider,
        message: `Orange Money authentication returned HTTP ${tokenRes.status}.`,
      };
    }
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    const initRes = await fetch('https://api.orange.com/orange-money-webpay/cm/v1/webpayment', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenJson.access_token || ''}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        merchant_key: process.env.ORANGE_MONEY_MERCHANT_KEY,
        currency: 'XAF',
        order_id: input.reference,
        amount: Math.round(input.amount),
        return_url: `${process.env.APP_URL || ''}/app/parent/history`,
        cancel_url: `${process.env.APP_URL || ''}/app/parent/fees`,
        notif_url: `${process.env.APP_URL || ''}/api/payments/webhook/orange_money`,
        lang: 'fr',
        reference: `SBC-${input.studentId}`,
      }),
    });
    if (!initRes.ok) {
      return {
        configured: true,
        status: 'failed',
        reference: input.reference,
        provider: input.provider,
        message: `Orange Money payment init returned HTTP ${initRes.status}.`,
      };
    }
    const initJson = (await initRes.json()) as { payment_url?: string };
    return {
      configured: true,
      status: 'pending',
      reference: input.reference,
      provider: input.provider,
      checkoutUrl: initJson.payment_url,
      message: 'Orange Money payment session created.',
    };
  }

  // AFG Bank / Futura Pay
  if (!status.afgBank) {
    return {
      configured: false,
      status: 'not_configured',
      reference: input.reference,
      provider: input.provider,
      message: 'AFG Bank / Futura Pay API credentials are not yet configured in Settings > Secrets.',
    };
  }
  const afgUrl = process.env.AFG_BANK_API_URL || '';
  if (!isSafeHttpsUrl(afgUrl)) {
    return {
      configured: false,
      status: 'failed',
      reference: input.reference,
      provider: input.provider,
      message: 'AFG_BANK_API_URL must be a valid public HTTPS endpoint.',
    };
  }
  const afgRes = await fetch(afgUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.AFG_BANK_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      reference: input.reference,
      amount: Math.round(input.amount),
      currency: 'XAF',
      phone: normalizeCmMsisdn(input.phone),
      studentId: input.studentId,
    }),
  });
  return {
    configured: true,
    status: afgRes.ok ? 'pending' : 'failed',
    reference: input.reference,
    provider: input.provider,
    message: afgRes.ok
      ? 'AFG Bank / Futura Pay transfer initiated.'
      : `AFG Bank request returned HTTP ${afgRes.status}.`,
  };
}

export async function sendWhatsAppCode(
  phone: string,
  code: string
): Promise<{ delivered: boolean; configured: boolean; message: string }> {
  if (!getIntegrationStatus().whatsapp) {
    return {
      delivered: false,
      configured: false,
      message: 'WhatsApp Business API credentials are not yet configured in Settings > Secrets.',
    };
  }
  const to = normalizeCmMsisdn(phone);
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID || '';
  const res = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.WHATSAPP_CLOUD_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: {
        body: `${code} is your verification code for SBC. For your security, do not share this code.`,
      },
    }),
  });
  return {
    delivered: res.ok,
    configured: true,
    message: res.ok ? 'Verification code sent via WhatsApp.' : `WhatsApp API returned HTTP ${res.status}.`,
  };
}

const processedWebhookIds = new Set<string>();

export function verifyWebhookSignature(
  rawBody: string,
  signature: string | undefined,
  secret: string | undefined
): boolean {
  if (!secret || !signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const sigBuf = Buffer.from(signature.replace(/^sha256=/, ''));
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export function markWebhookProcessed(eventId: string): boolean {
  if (processedWebhookIds.has(eventId)) return false;
  processedWebhookIds.add(eventId);
  if (processedWebhookIds.size > 5000) {
    const first = processedWebhookIds.values().next().value;
    if (first) processedWebhookIds.delete(first);
  }
  return true;
}

function getProviderSecret(key: PaymentProviderKey): string | undefined {
  switch (key) {
    case 'futura_pay':
      return process.env.FUTURA_PAY_WEBHOOK_SECRET;
    case 'mtn_momo':
      return process.env.MOMO_WEBHOOK_SECRET;
    case 'orange_money':
      return process.env.ORANGE_MONEY_WEBHOOK_SECRET;
    case 'afg_bank':
      return process.env.AFG_BANK_WEBHOOK_SECRET;
  }
}

export function getPaymentProvider(key: PaymentProviderKey): PaymentProvider {
  return {
    key,
    createCharge: (input) => initiatePaymentProvider({ ...input, provider: key }),
    verifyWebhook: (rawBody, signature) =>
      verifyWebhookSignature(rawBody, signature, getProviderSecret(key)),
    getStatus: async (reference) => {
      const s = getIntegrationStatus();
      const configured =
        key === 'futura_pay'
          ? s.futuraPay
          : key === 'mtn_momo'
          ? s.mtnMomo
          : key === 'orange_money'
          ? s.orangeMoney
          : s.afgBank;
      return {
        reference,
        provider: key,
        status: configured ? 'pending' : 'unknown',
        configured,
      };
    },
  };
}

export type ReminderTemplateKey =
  | 'installment_due_soon'
  | 'overdue'
  | 'payment_received'
  | 'absence_alert'
  | 'results_published';

const REMINDER_TEMPLATES: Record<
  ReminderTemplateKey,
  { en: (v: Record<string, string>) => string; fr: (v: Record<string, string>) => string }
> = {
  installment_due_soon: {
    en: (v) =>
      `Reminder (${v.school || 'SBC'}): Installment "${v.label || 'Tuition'}" of ${v.amount || ''} for ${v.student || 'your child'} is due on ${v.dueDate || 'soon'}.`,
    fr: (v) =>
      `Rappel (${v.school || 'SBC'}) : La tranche « ${v.label || 'Scolarité'} » de ${v.amount || ''} pour ${v.student || 'votre enfant'} est due le ${v.dueDate || 'bientôt'}.`,
  },
  overdue: {
    en: (v) =>
      `Urgent (${v.school || 'SBC'}): Balance of ${v.amount || ''} for ${v.student || 'your child'} (${v.label || 'Tuition'}) is overdue since ${v.dueDate || ''}.`,
    fr: (v) =>
      `Urgent (${v.school || 'SBC'}) : Le solde de ${v.amount || ''} pour ${v.student || 'votre enfant'} (${v.label || 'Scolarité'}) est en retard depuis le ${v.dueDate || ''}.`,
  },
  payment_received: {
    en: (v) =>
      `Payment received (${v.school || 'SBC'}): ${v.amount || ''} received for ${v.student || 'your child'} (Receipt ${v.receiptNo || ''}). Balance: ${v.balance || ''}.`,
    fr: (v) =>
      `Paiement reçu (${v.school || 'SBC'}) : ${v.amount || ''} reçus pour ${v.student || 'votre enfant'} (Reçu ${v.receiptNo || ''}). Solde : ${v.balance || ''}.`,
  },
  absence_alert: {
    en: (v) =>
      `Attendance notice (${v.school || 'SBC'}): ${v.student || 'Your child'} was absent for ${v.periods || '1'} period(s) on ${v.date || ''}.`,
    fr: (v) =>
      `Avis d'absence (${v.school || 'SBC'}) : ${v.student || 'Votre enfant'} a été absent(e) pour ${v.periods || '1'} période(s) le ${v.date || ''}.`,
  },
  results_published: {
    en: (v) =>
      `Results published (${v.school || 'SBC'}): Official results for ${v.student || 'your child'} (${v.term || 'Term'}) are now live in the Parent Portal.`,
    fr: (v) =>
      `Résultats publiés (${v.school || 'SBC'}) : Les résultats officiels de ${v.student || 'votre enfant'} (${v.term || 'Trimestre'}) sont disponibles sur le portail parent.`,
  },
};

const reminderRateMap = new Map<string, number>();

export async function sendWhatsAppTemplate(input: {
  template: ReminderTemplateKey;
  phone: string;
  language: 'en' | 'fr';
  optOut?: boolean;
  vars: Record<string, string>;
}): Promise<{
  delivered: boolean;
  configured: boolean;
  skipped?: 'opt_out' | 'rate_limit';
  preview: string;
  message: string;
}> {
  const preview = REMINDER_TEMPLATES[input.template][input.language](input.vars);

  if (input.optOut) {
    return {
      delivered: false,
      configured: getIntegrationStatus().whatsapp,
      skipped: 'opt_out',
      preview,
      message: 'Parent opted out of WhatsApp reminders.',
    };
  }

  const normalized = normalizeCmMsisdn(input.phone);
  const rateKey = `${normalized}:${input.template}`;
  const lastSent = reminderRateMap.get(rateKey) || 0;
  const minIntervalMs = input.template === 'payment_received' ? 0 : 12 * 3600_000;
  if (minIntervalMs > 0 && Date.now() - lastSent < minIntervalMs) {
    return {
      delivered: false,
      configured: getIntegrationStatus().whatsapp,
      skipped: 'rate_limit',
      preview,
      message: 'Rate limit active for this phone and reminder template.',
    };
  }

  if (!getIntegrationStatus().whatsapp) {
    return {
      delivered: false,
      configured: false,
      preview,
      message: 'WhatsApp Business API is not yet configured; showing preview message.',
    };
  }

  const res = await fetch(
    `https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.WHATSAPP_CLOUD_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: normalized,
        type: 'text',
        text: { body: preview },
      }),
    }
  );
  if (res.ok) {
    reminderRateMap.set(rateKey, Date.now());
  }
  return {
    delivered: res.ok,
    configured: true,
    preview,
    message: res.ok ? 'WhatsApp reminder sent.' : `WhatsApp API returned HTTP ${res.status}.`,
  };
}

