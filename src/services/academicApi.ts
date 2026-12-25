import type {
  AbsenceEntry,
  AttendanceRecord,
  AttendanceSession,
  CompiledAnnualReportCard,
  CompiledReportCard,
  CoveredSection,
  DisciplineRemark,
  LateArrival,
  LessonLog,
  LessonSubmission,
  LessonVerification,
  MarkEntry,
  MarkSheet,
  MarkSheetVersion,
  ReportCardCustomization,
  ReportClassBatch,
  ReportWorkflowStatus,
  RoleKey,
} from '@/types/domain';
import { compileAnnualClassReportCards, compileClassReportCards } from '@/lib/marks';
import { queueSyncMutation } from '@/lib/offlineDb';
import { publishSchoolEvent } from '@/lib/realtimeBus';
import { isSupabaseConfigured, supabase } from '@/lib/supabaseClient';
import { getDoualaDateIso, getDoualaTimeHm, isDoualaWeekday, schoolDaysBetweenDouala } from '@/lib/tz';
import { db, delay } from '@/services/mock/db';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const markSheetVersions: MarkSheetVersion[] = [];
const lessonSubmissions: LessonSubmission[] = [];
const lessonVerifications: LessonVerification[] = [];

function sortStudentsAlpha(classId: string) {
  return [...db.students]
    .filter((st) => st.classId === classId)
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}

function clampMark(val: number | null): number | null {
  if (val === null || Number.isNaN(val)) return null;
  if (val < 0 || val > 20) return null;
  return val;
}

export const marksService = {
  listSheets(): Promise<MarkSheet[]> {
    return delay(structuredClone(db.markSheets));
  },
  getOrCreateSheet(
    classId: string,
    subjectId: string,
    evaluation: 1 | 2 | 3 | 4 | 5 | 6,
    teacherId: string
  ): Promise<MarkSheet> {
    let sheet = db.markSheets.find(
      (s) => s.classId === classId && s.subjectId === subjectId && s.evaluation === evaluation
    );
    if (!sheet) {
      const students = sortStudentsAlpha(classId);
      const term = Math.ceil(evaluation / 2) as 1 | 2 | 3;
      sheet = {
        id: `ms-${classId}-${subjectId}-e${evaluation}`,
        schoolId: db.schools[0].id,
        classId,
        subjectId,
        teacherId,
        evaluation,
        term,
        status: 'Draft',
        version: 0,
        updatedAt: new Date().toISOString(),
        entries: students.map((st) => ({ studentId: st.id, ca: null, exam: null, examAbsent: false })),
      };
      db.markSheets.push(sheet);
    }
    return delay(structuredClone(sheet), 80);
  },
  updateEntry(sheetId: string, entry: MarkEntry): Promise<MarkSheet | undefined> {
    const sheet = db.markSheets.find((s) => s.id === sheetId);
    if (!sheet) return delay(undefined);

    const sanitized: MarkEntry = {
      studentId: entry.studentId,
      ca: clampMark(entry.ca),
      exam: entry.examAbsent ? null : clampMark(entry.exam),
      examAbsent: Boolean(entry.examAbsent),
    };
    const now = new Date().toISOString();

    const idx = sheet.entries.findIndex((e) => e.studentId === sanitized.studentId);
    if (idx === -1) sheet.entries.push(sanitized);
    else sheet.entries[idx] = sanitized;
    sheet.updatedAt = now;

    void queueSyncMutation(
      'mark_entry',
      `${sheetId}:${sanitized.studentId}`,
      'upsert',
      sanitized,
      now
    );
    return delay(structuredClone(sheet), 40);
  },
  async sendSheetSnapshot(
    sheetId: string,
    submittedBy: string,
    submittedByName: string
  ): Promise<{ sheet: MarkSheet; version: MarkSheetVersion } | undefined> {
    const sheet = db.markSheets.find((s) => s.id === sheetId);
    if (!sheet) return undefined;
    if (sheet.status === 'Sent to Principal' || sheet.status === 'Locked') {
      return undefined;
    }

    const existingVersions = markSheetVersions.filter((v) => v.sheetId === sheet.id);
    const nextVersionNo =
      existingVersions.reduce((m, v) => Math.max(m, v.version), sheet.version ?? 0) + 1;
    const now = new Date().toISOString();

    const snapshot: MarkSheetVersion = {
      id: `msv-${sheet.id}-v${nextVersionNo}`,
      sheetId: sheet.id,
      version: nextVersionNo,
      submittedBy,
      submittedByName,
      sentAt: now,
      entries: structuredClone(sheet.entries),
    };

    if (
      isSupabaseConfigured &&
      supabase &&
      UUID_RE.test(sheet.classId) &&
      UUID_RE.test(sheet.subjectId)
    ) {
      await supabase.rpc('send_mark_sheet_snapshot', {
        p_class_id: sheet.classId,
        p_subject_id: sheet.subjectId,
        p_evaluation_id: String(sheet.evaluation),
      });
    }

    markSheetVersions.unshift(snapshot);
    sheet.version = nextVersionNo;
    sheet.status = 'Sent to VP';
    sheet.submittedAt = now;
    sheet.updatedAt = now;

    void queueSyncMutation('mark_sheet_version', snapshot.id, 'upsert', snapshot, now);

    const clsName = db.classes.find((c) => c.id === sheet.classId)?.name ?? sheet.classId;
    const subName = db.subjects.find((s) => s.id === sheet.subjectId)?.name ?? sheet.subjectId;
    publishSchoolEvent({
      schoolId: sheet.schoolId,
      targetRole: 'vp',
      kind: 'mark_sheet_sent',
      title: `Mark sheet v${nextVersionNo} submitted`,
      message: `${submittedByName} sent ${subName} (${clsName}, E${sheet.evaluation}) v${nextVersionNo}.`,
      payload: {
        sheetId: sheet.id,
        version: nextVersionNo,
        classId: sheet.classId,
        subjectId: sheet.subjectId,
        evaluation: sheet.evaluation,
      },
    });

    return delay({ sheet: structuredClone(sheet), version: structuredClone(snapshot) }, 90);
  },
  listSheetVersions(sheetId: string): Promise<MarkSheetVersion[]> {
    return delay(
      structuredClone(
        markSheetVersions
          .filter((v) => v.sheetId === sheetId)
          .sort((a, b) => b.version - a.version)
      ),
      40
    );
  },
  async forwardSheetToPrincipal(
    sheetId: string,
    actorName: string
  ): Promise<MarkSheet | undefined> {
    const sheet = db.markSheets.find((s) => s.id === sheetId);
    if (!sheet) return undefined;
    if (sheet.status === 'Locked') return structuredClone(sheet);
    const now = new Date().toISOString();

    if (isSupabaseConfigured && supabase && UUID_RE.test(sheet.id)) {
      await supabase.rpc('forward_mark_sheet_to_principal', { p_sheet_id: sheet.id });
    }

    sheet.status = 'Sent to Principal';
    sheet.forwardedAt = now;
    sheet.updatedAt = now;
    const clsName = db.classes.find((c) => c.id === sheet.classId)?.name ?? sheet.classId;
    const subName = db.subjects.find((s) => s.id === sheet.subjectId)?.name ?? sheet.subjectId;
    publishSchoolEvent({
      schoolId: sheet.schoolId,
      targetRole: 'principal',
      kind: 'mark_sheet_forwarded',
      title: `Forwarded mark sheet`,
      message: `${actorName} forwarded ${subName} (${clsName}, E${sheet.evaluation}) v${sheet.version ?? 1} to Principal.`,
      payload: { sheetId: sheet.id, version: sheet.version ?? 1 },
    });
    return delay(structuredClone(sheet), 80);
  },
  async publishResults(params: {
    classId: string;
    evaluation?: 1 | 2 | 3 | 4 | 5 | 6;
    term?: 1 | 2 | 3;
    actorRole: RoleKey;
    actorName: string;
    allowedRoles: Array<'principal' | 'vp'>;
  }): Promise<number> {
    const canPublish =
      params.actorRole === 'platform' ||
      params.allowedRoles.includes(params.actorRole as 'principal' | 'vp');
    if (!canPublish) {
      throw new Error('Your role is not authorized to publish results to parents.');
    }
    const now = new Date().toISOString();
    if (isSupabaseConfigured && supabase && UUID_RE.test(params.classId)) {
      await supabase.rpc('publish_mark_sheet_results', {
        p_class_id: params.classId,
        p_evaluation_id: params.evaluation ? String(params.evaluation) : null,
      });
    }
    let count = 0;
    for (const s of db.markSheets) {
      if (s.classId !== params.classId) continue;
      if (params.evaluation && s.evaluation !== params.evaluation) continue;
      if (params.term && s.term !== params.term) continue;
      if (s.status === 'Sent to Principal' || s.status === 'Locked') {
        s.status = 'Locked';
        s.publishedAt = now;
        s.publishedBy = params.actorName;
        s.updatedAt = now;
        count += 1;
      }
    }
    if (count > 0) {
      const clsName = db.classes.find((c) => c.id === params.classId)?.name ?? params.classId;
      publishSchoolEvent({
        schoolId: db.schools[0].id,
        targetRole: 'parent',
        kind: 'results_published',
        title: `Results published`,
        message: `${params.actorName} published ${count} sheet(s) for ${clsName}.`,
        payload: { classId: params.classId, evaluation: params.evaluation, term: params.term, count },
      });
    }
    return delay(count, 100);
  },
  updateSheetStatus(sheetId: string, status: MarkSheet['status']): Promise<MarkSheet | undefined> {
    const sheet = db.markSheets.find((s) => s.id === sheetId);
    if (!sheet) return delay(undefined);
    sheet.status = status;
    sheet.updatedAt = new Date().toISOString();
    if (status === 'Sent to VP' || status === 'Sent to Principal') {
      sheet.submittedAt = new Date().toISOString();
    }
    return delay(structuredClone(sheet), 120);
  },
  simulateMissingForClass(classId: string, term: 1 | 2 | 3): Promise<number> {
    const cls = db.classes.find((c) => c.id === classId);
    if (!cls) return delay(0);
    const students = sortStudentsAlpha(classId);
    const evals = [(term - 1) * 2 + 1, (term - 1) * 2 + 2] as Array<1 | 2 | 3 | 4 | 5 | 6>;
    let created = 0;

    for (const subId of Object.keys(cls.subjectCoefs)) {
      for (const ev of evals) {
        const existing = db.markSheets.find(
          (m) => m.classId === classId && m.subjectId === subId && m.evaluation === ev
        );
        if (!existing) {
          db.markSheets.push({
            id: `ms-${classId}-${subId}-e${ev}`,
            schoolId: db.schools[0].id,
            classId,
            subjectId: subId,
            teacherId: db.staff.find((st) => st.subjectIds.includes(subId))?.id ?? 'st-01',
            evaluation: ev,
            term,
            status: 'Sent to Principal',
            version: 1,
            updatedAt: new Date().toISOString(),
            submittedAt: new Date().toISOString(),
            entries: students.map((st, idx) => ({
              studentId: st.id,
              ca: 10 + ((idx * 3) % 8),
              exam: 9 + ((idx * 5) % 9),
              examAbsent: false,
            })),
          });
          created += 1;
        } else if (existing.status === 'Draft') {
          existing.status = 'Sent to Principal';
          existing.submittedAt = new Date().toISOString();
        }
      }
    }
    return delay(created, 150);
  },
};

export const lessonService = {
  listLessons(teacherId?: string): Promise<LessonLog[]> {
    const items = teacherId ? db.lessons.filter((l) => l.teacherId === teacherId) : db.lessons;
    return delay(structuredClone([...items].sort((a, b) => b.date.localeCompare(a.date))));
  },
  listSubmissions(teacherId?: string): Promise<LessonSubmission[]> {
    const items = teacherId
      ? lessonSubmissions.filter((s) => s.teacherId === teacherId)
      : lessonSubmissions;
    return delay(structuredClone(items));
  },
  createLesson(
    input: Omit<LessonLog, 'id' | 'schoolId' | 'status' | 'edited' | 'createdAt' | 'updatedAt'>
  ): Promise<LessonLog> {
    if (!isDoualaWeekday(input.date)) {
      return Promise.reject(new Error('Lessons cannot be logged on weekends.'));
    }
    const now = new Date().toISOString();
    const log: LessonLog = {
      ...input,
      id: `les-${Date.now()}`,
      schoolId: db.schools[0].id,
      status: 'Saved',
      edited: false,
      createdAt: now,
      updatedAt: now,
    };
    db.lessons.unshift(log);
    void queueSyncMutation('lesson', log.id, 'upsert', log, now);
    return delay(structuredClone(log), 120);
  },
  updateLessonEditableFields(
    id: string,
    objectives: string,
    covered: CoveredSection[]
  ): Promise<LessonLog | undefined> {
    const log = db.lessons.find((l) => l.id === id);
    if (!log) return delay(undefined);
    const now = new Date().toISOString();
    // Locked fields (teacherId, classId, subjectId, date, periodCodes, title) are NEVER mutated
    log.objectives = objectives;
    log.covered = covered;
    log.edited = true;
    log.updatedAt = now;
    void queueSyncMutation(
      'lesson',
      log.id,
      'upsert',
      { id: log.id, objectives, covered, edited: true, updatedAt: now },
      now
    );
    return delay(structuredClone(log), 100);
  },
  async sendAllSaved(
    teacherId: string,
    teacherMeta?: { fullName?: string; qualification?: string; periodMonth?: string }
  ): Promise<{ count: number; submission: LessonSubmission | null }> {
    const now = new Date().toISOString();
    const periodMonth = teacherMeta?.periodMonth ?? getDoualaDateIso().slice(0, 7);
    const staff = db.staff.find((s) => s.id === teacherId);
    const teacherName = teacherMeta?.fullName || staff?.fullName || 'Teacher';
    const qualification = teacherMeta?.qualification || staff?.qualification || '';

    const toSend = db.lessons.filter((l) => l.teacherId === teacherId && l.status === 'Saved');
    if (toSend.length === 0) {
      return { count: 0, submission: null };
    }

    if (isSupabaseConfigured && supabase && UUID_RE.test(teacherId)) {
      await supabase.rpc('submit_lessons_to_admin', {
        p_period_month: periodMonth,
      });
    }

    let totalPeriods = 0;
    const lessonIds: string[] = [];
    for (const l of toSend) {
      l.status = 'Sent';
      l.updatedAt = now;
      totalPeriods += l.periodCodes.length;
      lessonIds.push(l.id);
    }

    const submission: LessonSubmission = {
      id: `lsub-${Date.now()}`,
      schoolId: db.schools[0].id,
      teacherId,
      teacherName,
      qualification,
      periodMonth,
      lessonIds,
      lessonCount: lessonIds.length,
      totalPeriods,
      sentAt: now,
    };
    lessonSubmissions.unshift(submission);

    void queueSyncMutation('lesson_submission', submission.id, 'upsert', submission, now);

    publishSchoolEvent({
      schoolId: submission.schoolId,
      targetRole: 'vp',
      kind: 'lesson_submission',
      title: `Lessons submitted by ${teacherName}`,
      message: `${teacherName}${qualification ? ` (${qualification})` : ''} sent ${submission.lessonCount} lesson(s) (${totalPeriods}P).`,
      payload: { ...submission },
    });
    publishSchoolEvent({
      schoolId: submission.schoolId,
      targetRole: 'principal',
      kind: 'lesson_submission',
      title: `Lessons submitted by ${teacherName}`,
      message: `${teacherName}${qualification ? ` (${qualification})` : ''} sent ${submission.lessonCount} lesson(s) (${totalPeriods}P).`,
      payload: { ...submission },
    });

    return delay({ count: lessonIds.length, submission: structuredClone(submission) }, 110);
  },
  deleteLesson(id: string): Promise<boolean> {
    const idx = db.lessons.findIndex((l) => l.id === id && l.status === 'Saved');
    if (idx === -1) return delay(false);
    db.lessons.splice(idx, 1);
    void queueSyncMutation('lesson', id, 'delete', { id }, new Date().toISOString());
    return delay(true, 100);
  },
  listVerifications(): Promise<LessonVerification[]> {
    return delay(structuredClone(lessonVerifications), 40);
  },
  async verifyLesson(
    lessonId: string,
    status: 'Verified' | 'Flagged',
    note: string,
    verifiedBy: string
  ): Promise<LessonVerification> {
    const now = new Date().toISOString();
    if (isSupabaseConfigured && supabase && UUID_RE.test(lessonId)) {
      await supabase.rpc('verify_lesson', {
        p_lesson_id: lessonId,
        p_status: status.toLowerCase(),
        p_note: note,
      });
    }
    const existingIdx = lessonVerifications.findIndex((v) => v.lessonId === lessonId);
    const row: LessonVerification = { lessonId, status, note: note.trim(), verifiedBy, verifiedAt: now };
    if (existingIdx === -1) lessonVerifications.unshift(row);
    else lessonVerifications[existingIdx] = row;

    const lesson = db.lessons.find((l) => l.id === lessonId);
    if (lesson) {
      publishSchoolEvent({
        schoolId: lesson.schoolId,
        targetRole: 'teacher',
        kind: 'lesson_verified',
        title: `Lesson ${status.toLowerCase()}`,
        message: `${verifiedBy} marked "${lesson.title}" as ${status}${note ? `: ${note}` : '.'}`,
        payload: { lessonId, status, note },
      });
    }
    return delay(structuredClone(row), 70);
  },
};

export interface BackdateCheckResult {
  allowed: boolean;
  reason?: string;
  backdated: boolean;
  schoolDaysBack: number;
}

export const attendanceService = {
  checkBackdatingAllowed(
    dateIso: string,
    windowDays = 2,
    isAdmin = false
  ): BackdateCheckResult {
    const today = getDoualaDateIso();
    if (!isDoualaWeekday(dateIso)) {
      return { allowed: false, reason: 'Weekend attendance is blocked.', backdated: false, schoolDaysBack: 0 };
    }
    if (dateIso > today) {
      return { allowed: false, reason: 'Future dates cannot be marked.', backdated: false, schoolDaysBack: 0 };
    }
    const back = schoolDaysBetweenDouala(dateIso, today);
    if (back > windowDays && !isAdmin) {
      return {
        allowed: false,
        reason: `Backdating is limited to ${windowDays} school day(s). Ask the Discipline Master for older sessions.`,
        backdated: true,
        schoolDaysBack: back,
      };
    }
    return { allowed: true, backdated: dateIso < today, schoolDaysBack: back };
  },
  getSession(
    classId: string,
    subjectId: string,
    date: string,
    periodCodes: string[],
    teacherId: string
  ): Promise<AttendanceSession> {
    const keyPeriods = [...periodCodes].sort().join(',');
    let session = db.attendanceSessions.find(
      (s) =>
        s.classId === classId &&
        s.subjectId === subjectId &&
        s.date === date &&
        [...s.periodCodes].sort().join(',') === keyPeriods
    );
    if (!session) {
      // Unmarked students are intentionally NOT stored until tapped or "All present" is clicked
      session = {
        id: `att-${classId}-${subjectId}-${date}-${keyPeriods}`,
        schoolId: db.schools[0].id,
        teacherId,
        classId,
        subjectId,
        date,
        periodCodes,
        markedAt: '',
        records: [],
      };
      db.attendanceSessions.push(session);
    }
    return delay(structuredClone(session), 60);
  },
  async saveSessionRecords(
    sessionId: string,
    records: AttendanceRecord[],
    options?: { teacherName?: string; windowDays?: number; isAdmin?: boolean }
  ): Promise<AttendanceSession | undefined> {
    const session = db.attendanceSessions.find((s) => s.id === sessionId);
    if (!session) return undefined;

    const check = this.checkBackdatingAllowed(
      session.date,
      options?.windowDays ?? 2,
      Boolean(options?.isAdmin)
    );
    if (!check.allowed) {
      return undefined;
    }

    const nowIso = new Date().toISOString();
    const markedHm = getDoualaTimeHm();

    session.records = records;
    session.markedAt = markedHm;

    // Sync absent entries into db.absences so DM dashboard updates immediately
    const absentStudentIds = new Set(records.filter((r) => !r.present).map((r) => r.studentId));
    db.absences = db.absences.filter(
      (a) =>
        !(
          a.classId === session.classId &&
          a.subjectId === session.subjectId &&
          a.date === session.date &&
          a.periodCodes.join(',') === session.periodCodes.join(',')
        )
    );
    for (const studentId of absentStudentIds) {
      db.absences.unshift({
        id: `abs-${session.id}-${studentId}`,
        schoolId: session.schoolId,
        studentId,
        classId: session.classId,
        date: session.date,
        periodCodes: session.periodCodes,
        periodsCount: session.periodCodes.length,
        subjectId: session.subjectId,
        teacherId: session.teacherId,
        justified: false,
      });
    }

    if (
      isSupabaseConfigured &&
      supabase &&
      UUID_RE.test(session.classId) &&
      UUID_RE.test(session.subjectId)
    ) {
      await supabase.rpc('save_attendance_session_with_audit', {
        p_class_id: session.classId,
        p_subject_id: session.subjectId,
        p_session_date: session.date,
        p_period_id: session.periodCodes[0] ?? 'P1',
        p_records: records.map((r) => ({
          student_id: r.studentId,
          status: r.present ? 'present' : 'absent',
        })),
      });
    }

    void queueSyncMutation(
      'attendance_session',
      session.id,
      'upsert',
      {
        sessionId: session.id,
        date: session.date,
        markedAt: markedHm,
        backdated: check.backdated,
        records,
      },
      nowIso
    );

    if (absentStudentIds.size > 0) {
      const clsName = db.classes.find((c) => c.id === session.classId)?.name ?? session.classId;
      const subName = db.subjects.find((s) => s.id === session.subjectId)?.abbr ?? session.subjectId;
      publishSchoolEvent({
        schoolId: session.schoolId,
        targetRole: 'dm',
        kind: 'attendance_absences',
        title: `${absentStudentIds.size} absence(s) recorded`,
        message: `${options?.teacherName ?? 'Teacher'} marked ${absentStudentIds.size} absent in ${clsName} (${subName}, ${session.date}${check.backdated ? ' · backdated' : ''}).`,
        payload: {
          sessionId: session.id,
          classId: session.classId,
          subjectId: session.subjectId,
          date: session.date,
          absentCount: absentStudentIds.size,
          backdated: check.backdated,
        },
      });
    }

    return delay(structuredClone(session), 60);
  },
  listAbsences(): Promise<AbsenceEntry[]> {
    return delay(structuredClone(db.absences));
  },
  toggleJustify(absenceId: string): Promise<AbsenceEntry | undefined> {
    const entry = db.absences.find((a) => a.id === absenceId);
    if (!entry) return delay(undefined);
    entry.justified = !entry.justified;
    return delay(structuredClone(entry), 80);
  },
  listLateArrivals(): Promise<LateArrival[]> {
    return delay(structuredClone(db.lateArrivals));
  },
  logLateArrival(input: Omit<LateArrival, 'id' | 'schoolId'>): Promise<LateArrival> {
    const item: LateArrival = {
      ...input,
      id: `lt-${Date.now()}`,
      schoolId: db.schools[0].id,
    };
    db.lateArrivals.unshift(item);
    return delay(structuredClone(item), 110);
  },
  listDiscipline(): Promise<DisciplineRemark[]> {
    return delay(structuredClone(db.disciplineRemarks));
  },
  addDisciplineRemark(input: Omit<DisciplineRemark, 'id' | 'schoolId'>): Promise<DisciplineRemark> {
    const item: DisciplineRemark = {
      ...input,
      id: `dr-${Date.now()}`,
      schoolId: db.schools[0].id,
    };
    db.disciplineRemarks.unshift(item);
    return delay(structuredClone(item), 110);
  },
  updateDisciplineRemark(
    id: string,
    patch: Partial<Pick<DisciplineRemark, 'category' | 'note' | 'date'>>
  ): Promise<DisciplineRemark | undefined> {
    const item = db.disciplineRemarks.find((d) => d.id === id);
    if (!item) return delay(undefined);
    Object.assign(item, patch);
    return delay(structuredClone(item), 90);
  },
  deleteDisciplineRemark(id: string): Promise<boolean> {
    const idx = db.disciplineRemarks.findIndex((d) => d.id === id);
    if (idx === -1) return delay(false);
    db.disciplineRemarks.splice(idx, 1);
    return delay(true, 80);
  },
};

export const reportCardService = {
  getCustomization(): Promise<ReportCardCustomization> {
    return delay(structuredClone(db.reportCustomization), 60);
  },
  updateCustomization(patch: Partial<ReportCardCustomization>): Promise<ReportCardCustomization> {
    db.reportCustomization = { ...db.reportCustomization, ...patch };
    return delay(structuredClone(db.reportCustomization), 70);
  },
  listBatches(): Promise<ReportClassBatch[]> {
    return delay(structuredClone(db.reportBatches), 60);
  },
  setBatchStatus(classId: string, term: 1 | 2 | 3, status: ReportWorkflowStatus): Promise<ReportClassBatch> {
    let batch = db.reportBatches.find((b) => b.classId === classId && b.term === term);
    if (!batch) {
      batch = { classId, term, status, generatedAt: '2026-12-17' };
      db.reportBatches.push(batch);
    } else {
      batch.status = status;
      if (!batch.generatedAt && status !== 'Not generated') batch.generatedAt = '2026-12-17';
    }
    return delay(structuredClone(batch), 100);
  },
  compileClass(classId: string, term: 1 | 2 | 3): Promise<CompiledReportCard[]> {
    const cls = db.classes.find((c) => c.id === classId) ?? db.classes[3];
    const students = db.students.filter((s) => s.classId === cls.id);
    const batch = db.reportBatches.find((b) => b.classId === cls.id && b.term === term);
    const cards = compileClassReportCards({
      school: db.schools[0],
      cls,
      allClasses: db.classes,
      students,
      allStudents: db.students,
      subjects: db.subjects,
      staff: db.staff,
      sheets: db.markSheets,
      absences: db.absences,
      lateArrivals: db.lateArrivals,
      term,
      observations: db.observations,
      status: batch?.status ?? 'Generated',
    });
    return delay(cards, 90);
  },
  saveObservation(studentId: string, term: 1 | 2 | 3 | 'annual', cm: string, pr: string): Promise<void> {
    db.observations[`${studentId}-${term}`] = { cm, pr };
    void queueSyncMutation('observation', `${studentId}-${term}`, 'upsert', { cm, pr });
    return delay(undefined, 70);
  },
  compileAnnualClass(classId: string): Promise<CompiledAnnualReportCard[]> {
    const cls = db.classes.find((c) => c.id === classId) ?? db.classes[3];
    const students = db.students.filter((s) => s.classId === cls.id);
    const cards = compileAnnualClassReportCards({
      school: db.schools[0],
      cls,
      allClasses: db.classes,
      students,
      allStudents: db.students,
      subjects: db.subjects,
      staff: db.staff,
      sheets: db.markSheets,
      absences: db.absences,
      lateArrivals: db.lateArrivals,
      observations: db.observations,
    });
    return delay(cards, 100);
  },
};
