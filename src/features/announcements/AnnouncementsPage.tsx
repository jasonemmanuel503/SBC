import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  LuBell,
  LuCheck,
  LuCloudOff,
  LuMegaphone,
  LuMessageSquare,
  LuSend,
  LuUsers,
} from 'react-icons/lu';
import type {
  AnnouncementAudience,
  AnnouncementChannel,
  AnnouncementRecord,
  ClassRoom,
  ParentAccount,
  SmsProviderId,
  StaffMember,
  Student,
} from '@/types/domain';
import { directoryService } from '@/services/schoolApi';
import {
  announcementsService,
  calculateSmsSegmentsClient,
  type ClientSmsGatewayStatus,
} from '@/services/announcementsApi';
import { useAppStore } from '@/store/useAppStore';
import { formatDateShort } from '@/lib/format';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card, FilterChip } from '@/components/ui/primitives';
import { OptionPicker } from '@/components/ui/Overlay';
import { Field, TextArea, TextInput } from '@/components/ui/forms';

const PROVIDER_LABELS: Record<SmsProviderId, string> = {
  nexah: 'Nexah (Douala)',
  mboasms: 'MboaSMS (Techsoft)',
  africas_talking: "Africa's Talking",
};

const AUDIENCE_LABELS: Record<AnnouncementAudience, string> = {
  all: 'Whole school',
  staff: 'All staff',
  parents: 'All parents',
  class: 'Specific class',
};

export function AnnouncementsPage() {
  const { session, school, showToast } = useAppStore();
  const role = session?.activeRole ?? 'teacher';
  const canBroadcast = announcementsService.canBroadcast(role);

  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [parents, setParents] = useState<ParentAccount[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [smsStatus, setSmsStatus] = useState<ClientSmsGatewayStatus | null>(null);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<AnnouncementAudience>('parents');
  const [classId, setClassId] = useState('');
  const [lang, setLang] = useState<'en' | 'fr' | 'bilingual'>('bilingual');
  const [channels, setChannels] = useState<AnnouncementChannel[]>(['in_app', 'sms']);
  const [preferredProvider, setPreferredProvider] = useState<SmsProviderId>('nexah');
  const [sending, setSending] = useState(false);
  const [filterAudience, setFilterAudience] = useState<'all_items' | AnnouncementAudience>('all_items');

  const loadData = useCallback(async () => {
    const [clsList, staffList, parentList, stuList, gwStatus] = await Promise.all([
      directoryService.listClasses(),
      directoryService.listStaff(),
      directoryService.listParents(),
      directoryService.listStudents(),
      announcementsService.fetchSmsStatus(),
    ]);
    // Keep Primary & Nursery hidden from the active UI for now.
    const activeClasses = clsList.filter((c) => c.section === 'secondary');
    setClasses(activeClasses);
    setClassId((prev) => prev || activeClasses[0]?.id || '');
    setStaff(staffList);
    setParents(parentList);
    setStudents(stuList);
    setSmsStatus(gwStatus);
    if (gwStatus.activeProvider) {
      setPreferredProvider(gwStatus.activeProvider);
    }

    let scopedClassIds: string[] = [];
    if (role === 'teacher' && session) {
      const me = staffList.find((s) => s.id === session.userId);
      scopedClassIds = me ? Array.from(new Set(me.assignments.map((a) => a.classId))) : [];
    } else if (role === 'parent' && session) {
      scopedClassIds = stuList
        .filter((st) => st.parentId === session.userId)
        .map((st) => st.classId);
    }
    const items = await announcementsService.listAnnouncements(role, scopedClassIds);
    setAnnouncements(items);
  }, [role, session]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const recipientPhones = useMemo(() => {
    const phones = new Set<string>();
    if (audience === 'staff' || audience === 'all') {
      for (const s of staff) {
        if (s.phone && s.status === 'Active') phones.add(s.phone);
      }
    }
    if (audience === 'parents' || audience === 'all') {
      for (const p of parents) {
        if (p.phone) phones.add(p.phone);
      }
    }
    if (audience === 'class' && classId) {
      const parentIds = new Set(students.filter((st) => st.classId === classId).map((st) => st.parentId));
      for (const p of parents) {
        if (parentIds.has(p.id) && p.phone) phones.add(p.phone);
      }
    }
    return Array.from(phones);
  }, [audience, classId, parents, staff, students]);

  const segmentInfo = useMemo(() => {
    const sample = `${title.trim()}${title.trim() && body.trim() ? ': ' : ''}${body.trim()}`;
    return calculateSmsSegmentsClient(sample);
  }, [title, body]);

  const toggleChannel = (ch: AnnouncementChannel) => {
    setChannels((prev) => {
      if (prev.includes(ch)) {
        if (prev.length === 1) return prev;
        return prev.filter((x) => x !== ch);
      }
      return [...prev, ch];
    });
  };

  const handleBroadcast = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      showToast('Enter both an announcement title and message.');
      return;
    }
    if (audience === 'class' && !classId) {
      showToast('Choose a target class.');
      return;
    }
    setSending(true);
    try {
      const result = await announcementsService.broadcastAnnouncement({
        schoolId: school.id,
        title,
        body,
        audience,
        classId: audience === 'class' ? classId : undefined,
        language: lang,
        channels,
        provider: channels.includes('sms') ? preferredProvider : undefined,
        recipients: recipientPhones,
        authorName: session?.fullName || 'Administration',
      });
      setTitle('');
      setBody('');
      showToast(result.feedback);
      await loadData();
    } finally {
      setSending(false);
    }
  };

  const filtered = useMemo(() => {
    if (filterAudience === 'all_items') return announcements;
    return announcements.filter((a) => a.audience === filterAudience);
  }, [announcements, filterAudience]);

  const queuedCount = announcements.filter((a) => a.smsStatus === 'queued_offline').length;
  const classNameFor = (id?: string) => classes.find((c) => c.id === id)?.name || id || '';

  return (
    <AppShell title="School Announcements">
      <div className="flex flex-col gap-4">
        {/* Summary KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Card className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[12px] bg-[var(--tint)] text-[var(--p)] flex items-center justify-center shrink-0">
              <LuMegaphone size={18} />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase text-[var(--mut)]">Total broadcasts</div>
              <div className="text-xl font-extrabold text-[var(--ink)] tabular-nums">
                {announcements.length}
              </div>
            </div>
          </Card>

          <Card className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[12px] bg-[#eff6ff] text-[#1d4ed8] flex items-center justify-center shrink-0">
              <LuMessageSquare size={18} />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase text-[var(--mut)]">Cameroon SMS gateway</div>
              <div className="text-sm font-extrabold text-[var(--ink)] truncate">
                {smsStatus?.configured && smsStatus.activeProvider
                  ? PROVIDER_LABELS[smsStatus.activeProvider]
                  : 'In-app / Offline queue'}
              </div>
            </div>
          </Card>

          <Card className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[12px] bg-[#fff7ed] text-[#c2410c] flex items-center justify-center shrink-0">
              <LuCloudOff size={18} />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase text-[var(--mut)]">Queued offline</div>
              <div className="text-xl font-extrabold text-[var(--ink)] tabular-nums">{queuedCount}</div>
            </div>
          </Card>
        </div>

        {/* Admin Broadcast Composer */}
        {canBroadcast && (
          <Card className="flex flex-col gap-4">
            <div className="flex flex-wrap items-start justify-between gap-2 pb-2 border-b border-[var(--line)]">
              <div>
                <h2 className="text-base font-extrabold text-[var(--ink)]">Broadcast a message</h2>
                <p className="text-xs text-[var(--mut)]">
                  Deliver immediately in-app and via affordable Cameroon 3rd-party SMS aggregators (Nexah, MboaSMS, or Africa’s Talking).
                </p>
              </div>
              <Badge tone={smsStatus?.configured ? 'primary' : 'amber'}>
                {smsStatus?.configured ? 'SMS API live' : 'SMS credentials pending'}
              </Badge>
            </div>

            {smsStatus && !smsStatus.configured && (
              <div className="rounded-[12px] border border-[#fde68a] bg-[#fffbeb] px-3.5 py-2.5 text-xs text-[#92400e]">
                {smsStatus.note}
              </div>
            )}

            <form onSubmit={handleBroadcast} className="flex flex-col gap-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <OptionPicker
                  label="Audience"
                  value={audience}
                  onChange={(v) => setAudience(v as AnnouncementAudience)}
                  options={[
                    { value: 'parents', label: 'All parents' },
                    { value: 'staff', label: 'All staff' },
                    { value: 'all', label: 'Whole school' },
                    { value: 'class', label: 'Specific class' },
                  ]}
                />
                {audience === 'class' && (
                  <OptionPicker
                    label="Target class"
                    value={classId}
                    onChange={setClassId}
                    options={classes.map((c) => ({ value: c.id, label: c.name }))}
                  />
                )}
                <OptionPicker
                  label="Language"
                  value={lang}
                  onChange={(v) => setLang(v as 'en' | 'fr' | 'bilingual')}
                  options={[
                    { value: 'bilingual', label: 'Bilingual (EN/FR)' },
                    { value: 'en', label: 'English' },
                    { value: 'fr', label: 'Français' },
                  ]}
                />
                <OptionPicker
                  label="SMS aggregator"
                  value={preferredProvider}
                  onChange={(v) => setPreferredProvider(v as SmsProviderId)}
                  options={[
                    { value: 'nexah', label: 'Nexah (Douala)' },
                    { value: 'mboasms', label: 'MboaSMS (Techsoft)' },
                    { value: 'africas_talking', label: "Africa's Talking" },
                  ]}
                />
              </div>

              <Field label="Title">
                <TextInput
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={160}
                  placeholder="e.g. Term 2 PTA Meeting / Réunion APE"
                />
              </Field>

              <Field label="Message">
                <TextArea
                  rows={4}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  maxLength={1600}
                  placeholder="Write a clear notice for parents or staff. Keep SMS messages concise to save credits."
                />
              </Field>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-[var(--bg)] border border-[var(--line)] px-3.5 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase text-[var(--mut)] mr-1">Channels:</span>
                  <FilterChip active={channels.includes('in_app')} onClick={() => toggleChannel('in_app')}>
                    <span className="inline-flex items-center gap-1">
                      <LuBell size={12} /> In-app alert
                    </span>
                  </FilterChip>
                  <FilterChip active={channels.includes('sms')} onClick={() => toggleChannel('sms')}>
                    <span className="inline-flex items-center gap-1">
                      <LuMessageSquare size={12} /> SMS gateway
                    </span>
                  </FilterChip>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--mut)]">
                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink)]">
                    <LuUsers size={13} /> {recipientPhones.length} recipient(s)
                  </span>
                  {channels.includes('sms') && (
                    <Badge tone={segmentInfo.encoding === 'UCS-2' ? 'amber' : 'neutral'}>
                      {segmentInfo.encoding} · {segmentInfo.charCount} chars · {segmentInfo.segments} SMS
                      {segmentInfo.segments > 1 ? ' parts' : ' part'}
                    </Badge>
                  )}
                </div>
              </div>

              {channels.includes('sms') && segmentInfo.encoding === 'UCS-2' && (
                <div className="text-[11px] text-[#92400e] bg-[#fffbeb] border border-[#fde68a] rounded-[10px] px-3 py-2">
                  French accents or special punctuation switch SMS encoding to UCS-2 (70 chars/part instead of 160). Remove accented characters if you want to cut SMS costs.
                </div>
              )}

              <div className="flex justify-end">
                <Button type="submit" disabled={sending} icon={<LuSend size={15} />}>
                  {sending ? 'Broadcasting…' : 'Send announcement'}
                </Button>
              </div>
            </form>
          </Card>
        )}

        {/* History Feed */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[var(--ink)]">
              {canBroadcast ? 'Broadcast history' : 'School notices'}
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all_items', 'All'],
                  ['parents', 'Parents'],
                  ['staff', 'Staff'],
                  ['class', 'Class'],
                ] as const
              ).map(([key, label]) => (
                <FilterChip
                  key={key}
                  active={filterAudience === key}
                  onClick={() => setFilterAudience(key)}
                >
                  {label}
                </FilterChip>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <Card className="text-center py-8 text-xs text-[var(--mut)]">
              No announcements match this filter yet.
            </Card>
          ) : (
            filtered.map((item) => (
              <Card key={item.id} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-[var(--ink)]">{item.title}</span>
                      <Badge tone="primary">
                        {item.audience === 'class'
                          ? classNameFor(item.classId)
                          : AUDIENCE_LABELS[item.audience]}
                      </Badge>
                      <Badge tone="neutral">{item.language.toUpperCase()}</Badge>
                    </div>
                    <div className="text-[11px] text-[var(--mut)] mt-0.5">
                      {item.authorName} · {formatDateShort(item.createdAt.slice(0, 10))}
                      {item.recipientCount > 0 ? ` · ${item.recipientCount} recipients` : ''}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.channels.includes('in_app') && (
                      <Badge tone="primary">
                        <span className="inline-flex items-center gap-1">
                          <LuCheck size={10} /> In-app
                        </span>
                      </Badge>
                    )}
                    {item.channels.includes('sms') && (
                      <Badge
                        tone={
                          item.smsStatus === 'sent'
                            ? 'primary'
                            : item.smsStatus === 'failed'
                            ? 'rose'
                            : 'amber'
                        }
                      >
                        {item.smsStatus === 'sent'
                          ? `SMS sent${item.smsProvider ? ` · ${PROVIDER_LABELS[item.smsProvider]}` : ''}`
                          : item.smsStatus === 'queued_offline'
                          ? 'SMS queued offline'
                          : item.smsStatus === 'failed'
                          ? 'SMS failed'
                          : `SMS ready (${item.smsSegments}p)`}
                      </Badge>
                    )}
                  </div>
                </div>
                <p className="text-xs text-[var(--ink)]/90 leading-relaxed whitespace-pre-line">
                  {item.body}
                </p>
              </Card>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
