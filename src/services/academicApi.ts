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
  MarkEntry,
  MarkSheet,
  ReportCardCustomization,
  ReportClassBatch,
  ReportWorkflowStatus,
} from '@/types/domain';
import { compileAnnualClassReportCards, compileClassReportCards } from '@/lib/marks';
import { queueSyncMutation } from '@/lib/offlineDb';
import { db, delay } from '@/services/mock/db';

export const marksService = {
  listSheets(): Promise<MarkSheet[]> {
    return delay(structuredClone(db.markSheets));
  },
  getOrCreateSheet(classId: string, subjectId: string, evaluation: 1 | 2 | 3 | 4 | 5 | 6, teacherId: string): Promise<MarkSheet> {
    let sheet = db.markSheets.find(
      (s) => s.classId === classId && s.subjectId === subjectId && s.evaluation === evaluation
    );
    if (!sheet) {
      const students = db.students.filter((st) => st.classId === classId);
      const term = (Math.ceil(evaluation / 2) as 1 | 2 | 3);
      sheet = {
        id: `ms-${classId}-${subjectId}-e${evaluation}`,
        schoolId: db.schools[0].id,
        classId,
        subjectId,
        teacherId,
        evaluation,
        term,
        status: 'Draft',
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
    const idx = sheet.entries.findIndex((e) => e.studentId === entry.studentId);
    if (idx === -1) sheet.entries.push(entry);
    else sheet.entries[idx] = entry;
    sheet.updatedAt = new Date().toISOString();
    void queueSyncMutation('mark_entry', `${sheetId}:${entry.studentId}`, 'upsert', entry);
    return delay(structuredClone(sheet), 60);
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
    const students = db.students.filter((s) => s.classId === classId);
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
  createLesson(input: Omit<LessonLog, 'id' | 'schoolId' | 'status' | 'edited' | 'createdAt' | 'updatedAt'>): Promise<LessonLog> {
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
    void queueSyncMutation('lesson', log.id, 'upsert', log);
    return delay(structuredClone(log), 120);
  },
  updateLessonEditableFields(id: string, objectives: string, covered: CoveredSection[]): Promise<LessonLog | undefined> {
    const log = db.lessons.find((l) => l.id === id);
    if (!log) return delay(undefined);
    log.objectives = objectives;
    log.covered = covered;
    log.edited = true;
    log.updatedAt = new Date().toISOString();
    return delay(structuredClone(log), 100);
  },
  sendAllSaved(teacherId: string): Promise<number> {
    let count = 0;
    db.lessons.forEach((l) => {
      if (l.teacherId === teacherId && l.status === 'Saved') {
        l.status = 'Sent';
        l.updatedAt = new Date().toISOString();
        count += 1;
      }
    });
    return delay(count, 130);
  },
  deleteLesson(id: string): Promise<boolean> {
    const idx = db.lessons.findIndex((l) => l.id === id && l.status === 'Saved');
    if (idx === -1) return delay(false);
    db.lessons.splice(idx, 1);
    return delay(true, 100);
  },
};

export const attendanceService = {
  getSession(classId: string, subjectId: string, date: string, periodCodes: string[], teacherId: string): Promise<AttendanceSession> {
    const keyPeriods = [...periodCodes].sort().join(',');
    let session = db.attendanceSessions.find(
      (s) => s.classId === classId && s.subjectId === subjectId && s.date === date && [...s.periodCodes].sort().join(',') === keyPeriods
    );
    if (!session) {
      const students = db.students.filter((st) => st.classId === classId);
      session = {
        id: `att-${classId}-${date}-${keyPeriods}`,
        schoolId: db.schools[0].id,
        teacherId,
        classId,
        subjectId,
        date,
        periodCodes,
        markedAt: '08:05',
        records: students.map((st) => ({ studentId: st.id, present: true })),
      };
      db.attendanceSessions.push(session);
    }
    return delay(structuredClone(session), 80);
  },
  saveSessionRecords(sessionId: string, records: AttendanceRecord[]): Promise<AttendanceSession | undefined> {
    const session = db.attendanceSessions.find((s) => s.id === sessionId);
    if (!session) return delay(undefined);
    session.records = records;
    const now = new Date();
    session.markedAt = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    return delay(structuredClone(session), 80);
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
