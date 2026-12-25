export type SmsProviderKey = 'nexah' | 'mboasms' | 'africas_talking';

export interface SmsSegmentInfo {
  encoding: 'GSM-7' | 'UCS-2';
  charCount: number;
  segmentLength: number;
  segments: number;
  maxSingle: number;
}

export interface SmsGatewayStatus {
  configured: boolean;
  activeProvider: SmsProviderKey | null;
  providers: Record<SmsProviderKey, boolean>;
  note: string;
}

export interface BulkSmsRequest {
  recipients: string[];
  message: string;
  provider?: SmsProviderKey;
  senderId?: string;
}

export interface BulkSmsResult {
  configured: boolean;
  status: 'sent' | 'partial' | 'in_app_only' | 'failed';
  provider: SmsProviderKey | null;
  encoding: 'GSM-7' | 'UCS-2';
  segments: number;
  totalRecipients: number;
  deliveredCount: number;
  failedCount: number;
  message: string;
}

// Standard GSM 03.38 basic alphabet + extended characters (count as 2 septets each).
const GSM7_BASIC =
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';
const GSM7_EXT = '^{}\\[~]|€';

export function calculateSmsSegments(text: string): SmsSegmentInfo {
  const input = text ?? '';
  let isGsm7 = true;
  let septets = 0;

  for (const ch of input) {
    if (GSM7_BASIC.includes(ch)) {
      septets += 1;
    } else if (GSM7_EXT.includes(ch)) {
      septets += 2;
    } else {
      isGsm7 = false;
      break;
    }
  }

  if (isGsm7) {
    const maxSingle = 160;
    const segmentLength = septets <= maxSingle ? maxSingle : 153;
    const segments = septets === 0 ? 1 : Math.ceil(septets / segmentLength);
    return { encoding: 'GSM-7', charCount: septets, segmentLength, segments, maxSingle };
  }

  const maxSingle = 70;
  const charCount = input.length;
  const segmentLength = charCount <= maxSingle ? maxSingle : 67;
  const segments = charCount === 0 ? 1 : Math.ceil(charCount / segmentLength);
  return { encoding: 'UCS-2', charCount, segmentLength, segments, maxSingle };
}

function normalizeCmMsisdn(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('237') && digits.length >= 12) return digits;
  if (digits.length === 9) return `237${digits}`;
  return digits;
}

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

export function getSmsStatus(): SmsGatewayStatus {
  const providers: Record<SmsProviderKey, boolean> = {
    nexah: Boolean(
      process.env.NEXAH_SMS_API_URL &&
        process.env.NEXAH_SMS_USER &&
        process.env.NEXAH_SMS_PASSWORD &&
        isSafeHttpsUrl(process.env.NEXAH_SMS_API_URL)
    ),
    mboasms: Boolean(
      process.env.MBOASMS_API_URL &&
        process.env.MBOASMS_USER_ID &&
        process.env.MBOASMS_PASSWORD &&
        isSafeHttpsUrl(process.env.MBOASMS_API_URL)
    ),
    africas_talking: Boolean(process.env.AT_USERNAME && process.env.AT_API_KEY),
  };

  const preferred = process.env.SMS_PROVIDER as SmsProviderKey | undefined;
  let activeProvider: SmsProviderKey | null = null;
  if (preferred && providers[preferred]) {
    activeProvider = preferred;
  } else if (providers.nexah) {
    activeProvider = 'nexah';
  } else if (providers.mboasms) {
    activeProvider = 'mboasms';
  } else if (providers.africas_talking) {
    activeProvider = 'africas_talking';
  }

  const configured = activeProvider !== null;
  return {
    configured,
    activeProvider,
    providers,
    note: configured
      ? `SMS routing active via ${activeProvider}.`
      : 'No Cameroon SMS aggregator configured yet. Announcements publish in-app and queue offline until Nexah, MboaSMS, or Africa\'s Talking credentials are set.',
  };
}

export async function sendBulkSms(input: BulkSmsRequest): Promise<BulkSmsResult> {
  const seg = calculateSmsSegments(input.message);
  const uniqueRecipients = Array.from(
    new Set(
      input.recipients
        .map(normalizeCmMsisdn)
        .filter((d) => d.length >= 9 && d.length <= 15)
    )
  );

  const status = getSmsStatus();
  const chosenProvider: SmsProviderKey | null =
    input.provider && status.providers[input.provider]
      ? input.provider
      : status.activeProvider;

  if (!chosenProvider) {
    return {
      configured: false,
      status: 'in_app_only',
      provider: null,
      encoding: seg.encoding,
      segments: seg.segments,
      totalRecipients: uniqueRecipients.length,
      deliveredCount: 0,
      failedCount: 0,
      message:
        'Broadcast published in-app. Configure NEXAH_SMS_*, MBOASMS_*, or AT_* server secrets to enable live SMS delivery.',
    };
  }

  if (uniqueRecipients.length === 0) {
    return {
      configured: true,
      status: 'failed',
      provider: chosenProvider,
      encoding: seg.encoding,
      segments: seg.segments,
      totalRecipients: 0,
      deliveredCount: 0,
      failedCount: 0,
      message: 'No valid recipient phone numbers were supplied.',
    };
  }

  try {
    if (chosenProvider === 'nexah') {
      const apiUrl = process.env.NEXAH_SMS_API_URL || '';
      const senderId = input.senderId || process.env.NEXAH_SMS_SENDER_ID || 'SBC';
      const res = await fetch(apiUrl, {
        method: 'POST',
        signal: AbortSignal.timeout(12_000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user: process.env.NEXAH_SMS_USER,
          password: process.env.NEXAH_SMS_PASSWORD,
          senderid: senderId.slice(0, 11),
          sms: input.message,
          mobiles: uniqueRecipients.join(','),
        }),
      });
      if (!res.ok) {
        return {
          configured: true,
          status: 'failed',
          provider: 'nexah',
          encoding: seg.encoding,
          segments: seg.segments,
          totalRecipients: uniqueRecipients.length,
          deliveredCount: 0,
          failedCount: uniqueRecipients.length,
          message: `Nexah SMS gateway returned HTTP ${res.status}.`,
        };
      }
      return {
        configured: true,
        status: 'sent',
        provider: 'nexah',
        encoding: seg.encoding,
        segments: seg.segments,
        totalRecipients: uniqueRecipients.length,
        deliveredCount: uniqueRecipients.length,
        failedCount: 0,
        message: `Dispatched ${uniqueRecipients.length} SMS message(s) via Nexah.`,
      };
    }

    if (chosenProvider === 'mboasms') {
      const apiUrl = process.env.MBOASMS_API_URL || '';
      const senderId = input.senderId || process.env.MBOASMS_SENDER_ID || 'SBC';
      const res = await fetch(apiUrl, {
        method: 'POST',
        signal: AbortSignal.timeout(12_000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user: process.env.MBOASMS_USER_ID,
          password: process.env.MBOASMS_PASSWORD,
          senderid: senderId.slice(0, 11),
          message: input.message,
          mobiles: uniqueRecipients.join(','),
        }),
      });
      if (!res.ok) {
        return {
          configured: true,
          status: 'failed',
          provider: 'mboasms',
          encoding: seg.encoding,
          segments: seg.segments,
          totalRecipients: uniqueRecipients.length,
          deliveredCount: 0,
          failedCount: uniqueRecipients.length,
          message: `MboaSMS gateway returned HTTP ${res.status}.`,
        };
      }
      return {
        configured: true,
        status: 'sent',
        provider: 'mboasms',
        encoding: seg.encoding,
        segments: seg.segments,
        totalRecipients: uniqueRecipients.length,
        deliveredCount: uniqueRecipients.length,
        failedCount: 0,
        message: `Dispatched ${uniqueRecipients.length} SMS message(s) via MboaSMS.`,
      };
    }

    // Africa's Talking REST API (pay-as-you-go fallback for Cameroon +237)
    const isSandbox = (process.env.AT_USERNAME || '').toLowerCase() === 'sandbox';
    const endpoint = isSandbox
      ? 'https://api.sandbox.africastalking.com/version1/messaging'
      : 'https://api.africastalking.com/version1/messaging';
    const senderId = input.senderId || process.env.AT_SENDER_ID || '';
    const form = new URLSearchParams({
      username: process.env.AT_USERNAME || '',
      to: uniqueRecipients.map((n) => `+${n}`).join(','),
      message: input.message,
      ...(senderId ? { from: senderId.slice(0, 11) } : {}),
    });

    const res = await fetch(endpoint, {
      method: 'POST',
      signal: AbortSignal.timeout(12_000),
      headers: {
        apiKey: process.env.AT_API_KEY || '',
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });
    if (!res.ok) {
      return {
        configured: true,
        status: 'failed',
        provider: 'africas_talking',
        encoding: seg.encoding,
        segments: seg.segments,
        totalRecipients: uniqueRecipients.length,
        deliveredCount: 0,
        failedCount: uniqueRecipients.length,
        message: `Africa's Talking gateway returned HTTP ${res.status}.`,
      };
    }
    const json = (await res.json().catch(() => null)) as {
      SMSMessageData?: { Recipients?: Array<{ statusCode?: number }> };
    } | null;
    const rows = json?.SMSMessageData?.Recipients ?? [];
    const deliveredCount =
      rows.length > 0
        ? rows.filter((r) => r.statusCode === 100 || r.statusCode === 101 || r.statusCode === 102).length
        : uniqueRecipients.length;
    const failedCount = Math.max(0, uniqueRecipients.length - deliveredCount);

    return {
      configured: true,
      status: failedCount === 0 ? 'sent' : deliveredCount > 0 ? 'partial' : 'failed',
      provider: 'africas_talking',
      encoding: seg.encoding,
      segments: seg.segments,
      totalRecipients: uniqueRecipients.length,
      deliveredCount,
      failedCount,
      message: `Dispatched ${deliveredCount}/${uniqueRecipients.length} SMS message(s) via Africa's Talking.`,
    };
  } catch {
    return {
      configured: true,
      status: 'failed',
      provider: chosenProvider,
      encoding: seg.encoding,
      segments: seg.segments,
      totalRecipients: uniqueRecipients.length,
      deliveredCount: 0,
      failedCount: uniqueRecipients.length,
      message: `Unable to reach ${chosenProvider} SMS gateway right now.`,
    };
  }
}
