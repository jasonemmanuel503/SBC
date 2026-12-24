import type {
  AbsenceEntry,
  AttendanceSession,
  ClassRoom,
  DisciplineRemark,
  FeeInstallment,
  LateArrival,
  LessonLog,
  MarkSheet,
  ParentAccount,
  PaymentRecord,
  PayrollLine,
  RateCard,
  ReportCardCustomization,
  ReportClassBatch,
  RoleDefinition,
  School,
  StaffMember,
  Student,
  Subject,
} from '@/types/domain';
import { DEFAULT_REPORT_CUSTOMIZATION } from '@/lib/reportTemplates';
import {
  SEED_CLASSES,
  SEED_PARENTS,
  SEED_RATE_CARDS,
  SEED_ROLES,
  SEED_SCHOOLS,
  SEED_STAFF,
  SEED_STUDENTS,
  SEED_SUBJECTS,
} from '@/services/mock/seed';
import {
  SEED_ABSENCES,
  SEED_ATTENDANCE_SESSIONS,
  SEED_DISCIPLINE,
  SEED_INSTALLMENTS,
  SEED_LATE_ARRIVALS,
  SEED_LESSONS,
  SEED_MARK_SHEETS,
  SEED_PAYMENTS,
  SEED_PAYROLL,
  SEED_REPORT_BATCHES,
} from '@/services/mock/seedAcademic';

export interface MockDb {
  schools: School[];
  subjects: Subject[];
  classes: ClassRoom[];
  staff: StaffMember[];
  parents: ParentAccount[];
  students: Student[];
  roles: RoleDefinition[];
  rateCards: RateCard[];
  markSheets: MarkSheet[];
  lessons: LessonLog[];
  attendanceSessions: AttendanceSession[];
  absences: AbsenceEntry[];
  lateArrivals: LateArrival[];
  disciplineRemarks: DisciplineRemark[];
  payroll: PayrollLine[];
  installments: FeeInstallment[];
  payments: PaymentRecord[];
  reportBatches: ReportClassBatch[];
  reportCustomization: ReportCardCustomization;
  observations: Record<string, { cm: string; pr: string }>;
}

export const db: MockDb = {
  schools: structuredClone(SEED_SCHOOLS),
  subjects: structuredClone(SEED_SUBJECTS),
  classes: structuredClone(SEED_CLASSES),
  staff: structuredClone(SEED_STAFF),
  parents: structuredClone(SEED_PARENTS),
  students: structuredClone(SEED_STUDENTS),
  roles: structuredClone(SEED_ROLES),
  rateCards: structuredClone(SEED_RATE_CARDS),
  markSheets: structuredClone(SEED_MARK_SHEETS),
  lessons: structuredClone(SEED_LESSONS),
  attendanceSessions: structuredClone(SEED_ATTENDANCE_SESSIONS),
  absences: structuredClone(SEED_ABSENCES),
  lateArrivals: structuredClone(SEED_LATE_ARRIVALS),
  disciplineRemarks: structuredClone(SEED_DISCIPLINE),
  payroll: structuredClone(SEED_PAYROLL),
  installments: structuredClone(SEED_INSTALLMENTS),
  payments: structuredClone(SEED_PAYMENTS),
  reportBatches: structuredClone(SEED_REPORT_BATCHES),
  reportCustomization: { ...DEFAULT_REPORT_CUSTOMIZATION },
  observations: {
    'stu-f4a-1-1': { cm: '', pr: '' },
  },
};

export function delay<T>(value: T, ms = 120): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}
