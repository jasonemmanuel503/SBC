import type {
  AnnouncementAudience,
  AnnouncementChannel,
  AnnouncementRecord,
  RoleKey,
  SmsProviderId,
} from '@/types/domain';
import { apiFetch } from '@/lib/apiClient';
import { loadCachedValue, queueSyncMutation, saveCachedValue } from '@/lib/offlineDb';
import { publishSchoolEvent } from '@/lib/realtimeBus';

const CACHE_KEY = 'announcements:list';

const ADMIN_ROLES: RoleKey[] = ['principal', 'vp', 'dm', 'adm', 'secretary'];

export interface SmsSegmentPreview {
  encoding: 'GSM-7' | 'UCS-2';
  charCount: number;
  segmentLength: number;
  segments: number;
  maxSingle: number;
}

export interface ClientSmsGatewayStatus {
  configured: boolean;
  activeProvider: SmsProviderId | null;
  providers: Record<SmsProviderId, boolean>;
  note: string;
}

const GSM7_BASIC =
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';
const GSM7_EXT = '^{}\\[~]|€';

export function calculateSmsSegmentsClient(text: string): SmsSegmentPreview {
  const input = text ?? '';
  let isGsm7 = true;
  let septets = 0;

  for (const ch of input) {
    if (GSM7_BASIC.includes(ch)) septets += 1;
    else if (GSM7_EXT.includes(ch)) septets += 2;
    else {
      isGsm7 = false;
      break;
    }
  }

  if (isGsm7) {
    const maxSingle = 160;
    const segmentLength = septets <= maxSingle ? maxSingle : 153;
    return {
      encoding: 'GSM-7',
      charCount: septets,
      segmentLength,
      segments: septets === 0 ? 1 : Math.ceil(septets / segmentLength),
      maxSingle,
    };
  }

  const maxSingle = 70;
  const charCount = input.length;
  const segmentLength = charCount <= maxSingle ? maxSingle : 67;
  return {
    encoding: 'UCS-2',
    charCount,
    segmentLength,
    segments: charCount === 0 ? 1 : Math.ceil(charCount / segmentLength),
    maxSingle,
  };
}

const SEED_ANNOUNCEMENTS: AnnouncementRecord[] = [
  {
    id: 'ann-seed-1',
    schoolId: 'sch-sbc',
    title: 'Term 2 PTA General Assembly',
    body: 'Dear parents, the Term 2 PTA meeting holds this Saturday at 09:00 AM in the College Hall. Please bring your child’s Term 1 report card.',
    audience: 'parents',
    language: 'en',
    channels: ['in_app', 'sms'],
    smsProvider: null,
    smsStatus: 'in_app_only',
    smsSegments: 1,
    smsEncoding: 'UCS-2',
    recipientCount: 18,
    authorName: 'Dr. Ngassa Paul',
    createdAt: '2026-12-20T08:30:00.000Z',
  },
  {
    id: 'ann-seed-2',
    schoolId: 'sch-sbc',
    title: 'Mark Submission Deadline — Evaluation 2',
    body: 'All teaching staff should finalize CA and Exam entries in the portal before Friday 16:00 so the VP can compile class statistics.',
    audience: 'staff',
    language: 'bilingual',
    channels: ['in_app'],
    smsProvider: null,
    smsStatus: 'in_app_only',
    smsSegments: 1,
    smsEncoding: 'GSM-7',
    recipientCount: 12,
    authorName: 'Mrs. Ngu Beatrice',
    createdAt: '2026-12-22T10:15:00.000Z',
  },
  {
    id: 'ann-seed-3',
    schoolId: 'sch-sbc',
    title: 'Form 4 Science Laboratory Practical',
    body: 'Form 4 Science learners must bring lab coats and closed shoes for Friday practical sessions.',
    audience: 'class',
    classId: 'cls-f4s',
    language: 'en',
    channels: ['in_app', 'sms'],
    smsProvider: null,
    smsStatus: 'in_app_only',
    smsSegments: 1,
    smsEncoding: 'GSM-7',
    recipientCount: 9,
    authorName: 'Mr. Eko Samuel',
    createdAt: '2026-12-23T14:00:00.000Z',
  },
];

async function readStore(): Promise<AnnouncementRecord[]> {
  const cached = await loadCachedValue<AnnouncementRecord[]>(CACHE_KEY);
  if (cached && Array.isArray(cached) && cached.length > 0) {
    return cached;
  }
  await saveCachedValue(CACHE_KEY, SEED_ANNOUNCEMENTS);
  return structuredClone(SEED_ANNOUNCEMENTS);
}

async function writeStore(list: AnnouncementRecord[]): Promise<void> {
  await saveCachedValue(CACHE_KEY, list.slice(0, 200));
}

export const announcementsService = {
  canBroadcast(role: RoleKey): boolean {
    return ADMIN_ROLES.includes(role);
  },

  async fetchSmsStatus(): Promise<ClientSmsGatewayStatus> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return {
        configured: false,
        activeProvider: null,
        providers: { nexah: false, mboasms: false, africas_talking: false },
        note: 'Offline mode active. SMS broadcasts will queue on this device and send once reconnected.',
      };
    }
    try {
      const res = await apiFetch('/api/announcements/sms-status');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as ClientSmsGatewayStatus;
    } catch {
      return {
        configured: false,
        activeProvider: null,
        providers: { nexah: false, mboasms: false, africas_talking: false },
        note: 'SMS gateway status unavailable. Announcements still deliver in-app.',
      };
    }
  },

  async listAnnouncements(role: RoleKey, classIds: string[] = []): Promise<AnnouncementRecord[]> {
    const local = await readStore();
    if (ADMIN_ROLES.includes(role)) return local;
    return local.filter((a) => {
      if (a.audience === 'all') return true;
      if (role === 'teacher' && a.audience === 'staff') return true;
      if (role === 'parent' && a.audience === 'parents') return true;
      if (a.audience === 'class' && a.classId) {
        return classIds.length === 0 || classIds.includes(a.classId);
      }
      return false;
    });
  },

  async broadcastAnnouncement(input: {
    schoolId: string;
    title: string;
    body: string;
    audience: AnnouncementAudience;
    classId?: string;
    language: 'en' | 'fr' | 'bilingual';
    channels: AnnouncementChannel[];
    provider?: SmsProviderId;
    recipients: string[];
    authorName: string;
  }): Promise<{ record: AnnouncementRecord; feedback: string }> {
    const seg = calculateSmsSegmentsClient(`${input.title}: ${input.body}`);
    const wantsSms = input.channels.includes('sms');
    const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

    let record: AnnouncementRecord = {
      id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      schoolId: input.schoolId,
      title: input.title.trim(),
      body: input.body.trim(),
      audience: input.audience,
      classId: input.audience === 'class' ? input.classId : undefined,
      language: input.language,
      channels: input.channels,
      smsProvider: null,
      smsStatus: wantsSms && !isOnline ? 'queued_offline' : 'in_app_only',
      smsSegments: seg.segments,
      smsEncoding: seg.encoding,
      recipientCount: input.recipients.length,
      authorName: input.authorName,
      createdAt: new Date().toISOString(),
    };

    let feedback = 'Announcement published in-app.';

    if (!isOnline) {
      await queueSyncMutation('announcement', record.id, 'upsert', {
        ...record,
        recipientCount: input.recipients.length,
      });
      feedback = wantsSms
        ? 'Saved offline. In-app notice is live here and SMS broadcast is queued until online.'
        : 'Saved offline and queued for sync.';
    } else {
      try {
        const res = await apiFetch('/api/announcements/broadcast', {
          method: 'POST',
          body: JSON.stringify({
            title: record.title,
            body: record.body,
            audience: record.audience,
            classId: record.classId,
            language: record.language,
            channels: record.channels,
            provider: input.provider,
            recipients: wantsSms ? input.recipients : undefined,
          }),
        });
        const json = (await res.json().catch(() => null)) as {
          announcement?: AnnouncementRecord;
          sms?: {
            status: AnnouncementRecord['smsStatus'];
            provider: SmsProviderId | null;
            segments: number;
            encoding: 'GSM-7' | 'UCS-2';
            message: string;
          };
          error?: string;
        } | null;

        if (res.ok && json?.announcement) {
          record = {
            ...record,
            id: json.announcement.id,
            smsProvider: json.sms?.provider ?? null,
            smsStatus: json.sms?.status ?? record.smsStatus,
            smsSegments: json.sms?.segments ?? record.smsSegments,
            smsEncoding: json.sms?.encoding ?? record.smsEncoding,
          };
          feedback = json.sms?.message || feedback;
        } else if (wantsSms) {
          record.smsStatus = 'queued_offline';
          await queueSyncMutation('announcement', record.id, 'upsert', record);
          feedback = json?.error || 'Gateway unreachable — queued offline for retry.';
        }
      } catch {
        record.smsStatus = wantsSms ? 'queued_offline' : 'in_app_only';
        await queueSyncMutation('announcement', record.id, 'upsert', record);
        feedback = 'Connection dropped — announcement saved offline and queued for sync.';
      }
    }

    const current = await readStore();
    await writeStore([record, ...current]);

    const targets: Array<'teacher' | 'parent' | 'admin'> =
      input.audience === 'staff'
        ? ['teacher', 'admin']
        : input.audience === 'parents'
        ? ['parent', 'admin']
        : ['teacher', 'parent', 'admin'];

    for (const targetRole of targets) {
      publishSchoolEvent({
        schoolId: input.schoolId,
        targetRole,
        kind: 'announcement',
        title: record.title,
        message: `${record.title} — ${record.authorName}`,
        payload: { announcementId: record.id, audience: record.audience, classId: record.classId },
      });
    }

    return { record, feedback };
  },
};
