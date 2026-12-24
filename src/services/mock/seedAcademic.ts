import type {
  AbsenceEntry,
  AttendanceSession,
  DisciplineRemark,
  FeeInstallment,
  LateArrival,
  LessonLog,
  MarkSheet,
  PaymentRecord,
  PayrollLine,
  ReportClassBatch,
} from '@/types/domain';
import { SEED_CLASSES, SEED_STAFF, SEED_STUDENTS } from '@/services/mock/seed';

// Deterministic pseudo-random helper so numbers look realistic and stay stable
function seededScore(seed: number, min: number, max: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  const r = x - Math.floor(x);
  return Math.round(min + r * (max - min));
}

function buildMarkSheets(): MarkSheet[] {
  const sheets: MarkSheet[] = [];
  const f4a = SEED_CLASSES.find((c) => c.id === 'cls-f4a')!;
  const f4s = SEED_CLASSES.find((c) => c.id === 'cls-f4s')!;
  const f4aStudents = SEED_STUDENTS.filter((s) => s.classId === 'cls-f4a');
  const f4sStudents = SEED_STUDENTS.filter((s) => s.classId === 'cls-f4s');

  const teacherForSubject = (subId: string): string => {
    const match = SEED_STAFF.find((st) => st.subjectIds.includes(subId) && st.roles.includes('teacher'));
    return match?.id ?? 'st-01';
  };

  // Match Lawan Laure's reference card values exactly for Form 4 Arts Term 1
  const lawanOverrides: Record<string, [number, number, number, number]> = {
    'sub-eng': [11, 13, 15, 8],
    'sub-fre': [11, 15, 15, 14],
    'sub-lit': [11, 8, 14, 11],
    'sub-csc': [8, 15, 13, 11],
    'sub-mat': [14, 11, 10, 10],
    'sub-com': [8, 15, 9, 9],
    'sub-eco': [14, 15, 12, 8],
    'sub-geo': [15, 12, 7, 8],
    'sub-his': [13, 7, 8, 12],
    'sub-rel': [13, 11, 8, 8],
    'sub-cit': [8, 10, 9, 15],
    'sub-man': [15, 8, 10, 7],
    'sub-spe': [11, 13, 13, 7],
  };

  Object.keys(f4a.subjectCoefs).forEach((subId, sIdx) => {
    ([1, 2] as const).forEach((ev) => {
      // Leave one EVA 2 sheet in Draft on Form 4 Arts? No, keep F4A complete so report cards compile immediately;
      // Leave F4S Physics EVA 2 missing so the compile checklist shows a realistic pending sheet!
      const status: MarkSheet['status'] =
        ev === 1 ? 'Sent to Principal' : sIdx % 3 === 0 ? 'Sent to VP' : 'Sent to Principal';

      sheets.push({
        id: `ms-f4a-${subId}-e${ev}`,
        schoolId: 'sch-sbc',
        classId: 'cls-f4a',
        subjectId: subId,
        teacherId: teacherForSubject(subId),
        evaluation: ev,
        term: 1,
        status,
        updatedAt: '2026-12-16T14:20:00Z',
        submittedAt: '2026-12-16T15:00:00Z',
        entries: f4aStudents.map((st, stIdx) => {
          if (st.id === 'stu-f4a-1' && lawanOverrides[subId]) {
            const ov = lawanOverrides[subId];
            return {
              studentId: st.id,
              ca: ev === 1 ? ov[0] : ov[2],
              exam: ev === 1 ? ov[1] : ov[3],
              examAbsent: false,
            };
          }
          const seed = sIdx * 100 + stIdx * 7 + ev * 13;
          const absent = subId === 'sub-eng' && ev === 2 && stIdx === 13;
          return {
            studentId: st.id,
            ca: seededScore(seed, 10, 18),
            exam: absent ? null : seededScore(seed + 3, 9, 19),
            examAbsent: absent,
          };
        }),
      });
    });
  });

  Object.keys(f4s.subjectCoefs).forEach((subId, sIdx) => {
    ([1, 2] as const).forEach((ev) => {
      // Omit EVA 2 for Chemistry on Form 4 Science so the checklist demonstrates missing-sheet handling
      if (subId === 'sub-che' && ev === 2) return;
      sheets.push({
        id: `ms-f4s-${subId}-e${ev}`,
        schoolId: 'sch-sbc',
        classId: 'cls-f4s',
        subjectId: subId,
        teacherId: subId === 'sub-csc' || subId === 'sub-bio' ? 'st-01' : teacherForSubject(subId),
        evaluation: ev,
        term: 1,
        status: subId === 'sub-csc' && ev === 2 ? 'Draft' : 'Sent to Principal',
        updatedAt: '2026-12-15T11:30:00Z',
        submittedAt: subId === 'sub-csc' && ev === 2 ? undefined : '2026-12-15T16:10:00Z',
        entries: f4sStudents.map((st, stIdx) => {
          const seed = 500 + sIdx * 89 + stIdx * 11 + ev * 19;
          return {
            studentId: st.id,
            ca: seededScore(seed, 10, 19),
            exam: seededScore(seed + 5, 9, 19),
            examAbsent: false,
          };
        }),
      });
    });
  });

  return sheets;
}

export const SEED_MARK_SHEETS: MarkSheet[] = buildMarkSheets();

export const SEED_LESSONS: LessonLog[] = [
  {
    id: 'les-1',
    schoolId: 'sch-sbc',
    teacherId: 'st-01',
    classId: 'cls-f4s',
    subjectId: 'sub-csc',
    date: '2026-12-16',
    periodCodes: ['P1', 'P2'],
    title: 'Logic Gates and Truth Tables',
    objectives: '• Identify AND, OR, NOT and NAND gates\n• Construct truth tables for 2-input circuits',
    covered: [
      { id: 'cs-1', subtitle: 'Basic Logic Gates', notes: 'Drew standard symbols and reviewed binary inputs.' },
      { id: 'cs-2', subtitle: 'Guided Practice', notes: 'Students completed 4 circuit truth tables in groups.' },
    ],
    status: 'Sent',
    edited: false,
    createdAt: '2026-12-16T09:05:00Z',
    updatedAt: '2026-12-16T09:10:00Z',
  },
  {
    id: 'les-2',
    schoolId: 'sch-sbc',
    teacherId: 'st-01',
    classId: 'cls-f4a',
    subjectId: 'sub-eng',
    date: '2026-12-15',
    periodCodes: ['P3'],
    title: 'Formal Letter Writing',
    objectives: '• Format sender and recipient addresses properly\n• Use formal tone for application letters',
    covered: [
      { id: 'cs-3', subtitle: 'Structure Review', notes: 'Analyzed sample letter on the board.' },
    ],
    status: 'Saved',
    edited: false,
    createdAt: '2026-12-15T10:05:00Z',
    updatedAt: '2026-12-15T10:05:00Z',
  },
  {
    id: 'les-3',
    schoolId: 'sch-sbc',
    teacherId: 'st-01',
    classId: 'cls-f4s',
    subjectId: 'sub-bio',
    date: '2026-12-14',
    periodCodes: ['P5', 'P6'],
    title: 'Cell Division: Mitosis Phases',
    objectives: '• Sequence prophase, metaphase, anaphase, and telophase\n• Distinguish plant and animal cytokinesis',
    covered: [
      { id: 'cs-4', subtitle: 'Microscope Observation', notes: 'Onion root tip slides inspected.' },
    ],
    status: 'Sent',
    edited: true,
    createdAt: '2026-12-14T12:35:00Z',
    updatedAt: '2026-12-14T15:10:00Z',
  },
  {
    id: 'les-4',
    schoolId: 'sch-sbc',
    teacherId: 'st-06',
    classId: 'cls-f4a',
    subjectId: 'sub-geo',
    date: '2026-12-16',
    periodCodes: ['P4'],
    title: 'Relief Regions of Cameroon',
    objectives: '• Locate the Adamawa Plateau and Western Highlands on a map',
    covered: [{ id: 'cs-5', subtitle: 'Map Sketching', notes: 'Students labeled key elevations.' }],
    status: 'Sent',
    edited: false,
    createdAt: '2026-12-16T10:50:00Z',
    updatedAt: '2026-12-16T10:50:00Z',
  },
  {
    id: 'les-5',
    schoolId: 'sch-sbc',
    teacherId: 'st-05',
    classId: 'cls-f4a',
    subjectId: 'sub-mat',
    date: '2026-12-16',
    periodCodes: ['P7', 'P8'],
    title: 'Quadratic Equations by Factorization',
    objectives: '• Factorize trinomials and solve for roots',
    covered: [{ id: 'cs-6', subtitle: 'Worked Examples', notes: 'Exercises 1–10 on page 84.' }],
    status: 'Sent',
    edited: false,
    createdAt: '2026-12-16T14:35:00Z',
    updatedAt: '2026-12-16T14:35:00Z',
  },
];

export const SEED_ABSENCES: AbsenceEntry[] = [
  // Give Lawan Laure 12 periods = 9 hours unjustified to match the reference report card exactly!
  { id: 'abs-1', schoolId: 'sch-sbc', studentId: 'stu-f4a-1', classId: 'cls-f4a', date: '2026-12-03', periodCodes: ['P1', 'P2', 'P3', 'P4'], periodsCount: 4, subjectId: 'sub-eng', teacherId: 'st-01', justified: false },
  { id: 'abs-2', schoolId: 'sch-sbc', studentId: 'stu-f4a-1', classId: 'cls-f4a', date: '2026-12-09', periodCodes: ['P5', 'P6', 'P7', 'P8'], periodsCount: 4, subjectId: 'sub-mat', teacherId: 'st-05', justified: false },
  { id: 'abs-3', schoolId: 'sch-sbc', studentId: 'stu-f4a-1', classId: 'cls-f4a', date: '2026-12-15', periodCodes: ['P1', 'P2', 'P3', 'P4'], periodsCount: 4, subjectId: 'sub-fre', teacherId: 'st-02', justified: false },
  { id: 'abs-4', schoolId: 'sch-sbc', studentId: 'stu-f4a-3', classId: 'cls-f4a', date: '2026-12-10', periodCodes: ['P1', 'P2'], periodsCount: 2, subjectId: 'sub-geo', teacherId: 'st-06', justified: true, reason: 'Medical note submitted' },
  { id: 'abs-5', schoolId: 'sch-sbc', studentId: 'stu-f4a-6', classId: 'cls-f4a', date: '2026-12-11', periodCodes: ['P3', 'P4'], periodsCount: 2, subjectId: 'sub-his', teacherId: 'st-01', justified: false },
  { id: 'abs-6', schoolId: 'sch-sbc', studentId: 'stu-f4s-2', classId: 'cls-f4s', date: '2026-12-12', periodCodes: ['P5', 'P6', 'P7'], periodsCount: 3, subjectId: 'sub-phy', teacherId: 'st-09', justified: true, reason: 'Family bereavement' },
  { id: 'abs-7', schoolId: 'sch-sbc', studentId: 'stu-f4s-5', classId: 'cls-f4s', date: '2026-12-16', periodCodes: ['P1', 'P2'], periodsCount: 2, subjectId: 'sub-csc', teacherId: 'st-01', justified: false },
  { id: 'abs-8', schoolId: 'sch-sbc', studentId: 'stu-f4a-10', classId: 'cls-f4a', date: '2026-12-16', periodCodes: ['P7', 'P8'], periodsCount: 2, subjectId: 'sub-eco', teacherId: 'st-08', justified: false },
];

export const SEED_LATE_ARRIVALS: LateArrival[] = [
  { id: 'lt-1', schoolId: 'sch-sbc', studentId: 'stu-f4a-3', classId: 'cls-f4a', date: '2026-12-11', minutes: 15, reason: 'Heavy rain' },
  { id: 'lt-2', schoolId: 'sch-sbc', studentId: 'stu-f4s-5', classId: 'cls-f4s', date: '2026-12-14', minutes: 25, reason: 'Transport delay' },
  { id: 'lt-3', schoolId: 'sch-sbc', studentId: 'stu-f4a-6', classId: 'cls-f4a', date: '2026-12-16', minutes: 10, reason: 'Late at gate' },
];

export const SEED_DISCIPLINE: DisciplineRemark[] = [
  { id: 'dr-1', schoolId: 'sch-sbc', studentId: 'stu-f4a-6', classId: 'cls-f4a', date: '2026-12-11', category: 'Warning', note: 'Disrupted class during afternoon revision.', recordedBy: 'Mr. Eko Samuel' },
  { id: 'dr-2', schoolId: 'sch-sbc', studentId: 'stu-f4a-2', classId: 'cls-f4a', date: '2026-12-12', category: 'Merit', note: 'Led peer tutoring circle for French grammar.', recordedBy: 'Mrs. Ngu Beatrice' },
  { id: 'dr-3', schoolId: 'sch-sbc', studentId: 'stu-f4s-5', classId: 'cls-f4s', date: '2026-12-15', category: 'Parent call', note: 'Called guardian regarding repeated lateness.', recordedBy: 'Mr. Eko Samuel' },
];

export const SEED_ATTENDANCE_SESSIONS: AttendanceSession[] = [
  {
    id: 'att-1',
    schoolId: 'sch-sbc',
    teacherId: 'st-01',
    classId: 'cls-f4s',
    subjectId: 'sub-csc',
    date: '2026-12-16',
    periodCodes: ['P1', 'P2'],
    markedAt: '07:42',
    records: SEED_STUDENTS.filter((s) => s.classId === 'cls-f4s').map((s, idx) => ({
      studentId: s.id,
      present: idx !== 4,
    })),
  },
];

export const SEED_PAYROLL: PayrollLine[] = [
  { id: 'pay-01', schoolId: 'sch-sbc', staffId: 'st-01', month: '2026-12', baseSalary: 180000, periodsTaught: 36, contractPeriods: 32, extraPeriods: 4, extraPeriodRate: 2500, extraPay: 10000, grossTotal: 190000, deductions: 0, netPay: 190000, status: 'Awaiting approval' },
  { id: 'pay-02', schoolId: 'sch-sbc', staffId: 'st-02', month: '2026-12', baseSalary: 180000, periodsTaught: 32, contractPeriods: 32, extraPeriods: 0, extraPeriodRate: 2500, extraPay: 0, grossTotal: 180000, deductions: 0, netPay: 180000, status: 'Awaiting approval' },
  { id: 'pay-03', schoolId: 'sch-sbc', staffId: 'st-03', month: '2026-12', baseSalary: 145000, periodsTaught: 34, contractPeriods: 32, extraPeriods: 2, extraPeriodRate: 2200, extraPay: 4400, grossTotal: 149400, deductions: 0, netPay: 149400, status: 'Awaiting approval' },
  { id: 'pay-04', schoolId: 'sch-sbc', staffId: 'st-04', month: '2026-12', baseSalary: 145000, periodsTaught: 28, contractPeriods: 32, extraPeriods: 0, extraPeriodRate: 2200, extraPay: 0, grossTotal: 145000, deductions: 0, netPay: 145000, status: 'Approved' },
  { id: 'pay-05', schoolId: 'sch-sbc', staffId: 'st-05', month: '2026-12', baseSalary: 180000, periodsTaught: 35, contractPeriods: 32, extraPeriods: 3, extraPeriodRate: 2500, extraPay: 7500, grossTotal: 187500, deductions: 0, netPay: 187500, status: 'Approved' },
  { id: 'pay-06', schoolId: 'sch-sbc', staffId: 'st-06', month: '2026-12', baseSalary: 145000, periodsTaught: 33, contractPeriods: 32, extraPeriods: 1, extraPeriodRate: 2200, extraPay: 2200, grossTotal: 147200, deductions: 0, netPay: 147200, status: 'Awaiting approval' },
  { id: 'pay-07', schoolId: 'sch-sbc', staffId: 'st-07', month: '2026-12', baseSalary: 0, periodsTaught: 24, contractPeriods: 0, extraPeriods: 24, extraPeriodRate: 2500, extraPay: 60000, grossTotal: 60000, deductions: 0, netPay: 60000, status: 'Draft' },
  { id: 'pay-08', schoolId: 'sch-sbc', staffId: 'st-08', month: '2026-12', baseSalary: 180000, periodsTaught: 32, contractPeriods: 32, extraPeriods: 0, extraPeriodRate: 2500, extraPay: 0, grossTotal: 180000, deductions: 0, netPay: 180000, status: 'Paid' },
  { id: 'pay-09', schoolId: 'sch-sbc', staffId: 'st-09', month: '2026-12', baseSalary: 0, periodsTaught: 30, contractPeriods: 0, extraPeriods: 30, extraPeriodRate: 3000, extraPay: 90000, grossTotal: 90000, deductions: 0, netPay: 90000, status: 'Awaiting approval' },
  { id: 'pay-10', schoolId: 'sch-sbc', staffId: 'st-10', month: '2026-12', baseSalary: 145000, periodsTaught: 30, contractPeriods: 32, extraPeriods: 0, extraPeriodRate: 2200, extraPay: 0, grossTotal: 145000, deductions: 0, netPay: 145000, status: 'Paid' },
];

export const SEED_INSTALLMENTS: FeeInstallment[] = SEED_STUDENTS.slice(0, 30).flatMap((st, idx) => {
  const cls = SEED_CLASSES.find((c) => c.id === st.classId) ?? SEED_CLASSES[0];
  const t1 = Math.round(cls.annualFee * 0.4);
  const t2 = Math.round(cls.annualFee * 0.35);
  const t3 = cls.annualFee - t1 - t2;

  const isLawanLaure = st.id === 'stu-f4a-1';
  const isLawanBoris = st.id === 'stu-f4s-1';

  const t1Paid = true;
  const t2Paid = isLawanLaure ? 0 : isLawanBoris ? Math.round(t2 / 2) : idx % 3 === 0 ? t2 : idx % 3 === 1 ? 25000 : 0;

  return [
    {
      id: `ins-${st.id}-1`,
      schoolId: 'sch-sbc',
      studentId: st.id,
      label: '1st Installment (Registration & Term 1)',
      dueDate: '2026-09-30',
      amount: t1,
      paidAmount: t1Paid ? t1 : 0,
      status: t1Paid ? 'Paid' : 'Overdue',
    },
    {
      id: `ins-${st.id}-2`,
      schoolId: 'sch-sbc',
      studentId: st.id,
      label: '2nd Installment (Term 2)',
      dueDate: '2026-12-10',
      amount: t2,
      paidAmount: t2Paid,
      status: t2Paid >= t2 ? 'Paid' : t2Paid > 0 ? 'Partial' : 'Overdue',
    },
    {
      id: `ins-${st.id}-3`,
      schoolId: 'sch-sbc',
      studentId: st.id,
      label: '3rd Installment (Term 3)',
      dueDate: '2027-03-15',
      amount: t3,
      paidAmount: 0,
      status: 'Upcoming',
    },
  ];
});

export const SEED_PAYMENTS: PaymentRecord[] = [
  { id: 'pmt-1', schoolId: 'sch-sbc', receiptNo: 'SBC-RCP-2601', studentId: 'stu-f4a-1', parentId: 'pa-01', amount: 90000, method: 'MTN MoMo', reference: 'MOMO-8829140', date: '2026-09-18', status: 'Confirmed' },
  { id: 'pmt-2', schoolId: 'sch-sbc', receiptNo: 'SBC-RCP-2602', studentId: 'stu-f4s-1', parentId: 'pa-01', amount: 96000, method: 'Orange Money', reference: 'OM-4410293', date: '2026-09-20', status: 'Confirmed' },
  { id: 'pmt-3', schoolId: 'sch-sbc', receiptNo: 'SBC-RCP-2603', studentId: 'stu-f4s-1', parentId: 'pa-01', amount: 42000, method: 'MTN MoMo', reference: 'MOMO-9120445', date: '2026-11-28', status: 'Confirmed' },
  { id: 'pmt-4', schoolId: 'sch-sbc', receiptNo: 'SBC-RCP-2604', studentId: 'stu-f4a-2', parentId: 'pa-02', amount: 90000, method: 'Bank Transfer', reference: 'AFG-002918', date: '2026-09-25', status: 'Confirmed' },
  { id: 'pmt-5', schoolId: 'sch-sbc', receiptNo: 'SBC-RCP-2605', studentId: 'stu-f4a-3', parentId: 'pa-03', amount: 90000, method: 'Cash', reference: 'CASH-1102', date: '2026-09-29', status: 'Confirmed', recordedBy: 'Mr. Bate Richard' },
  { id: 'pmt-6', schoolId: 'sch-sbc', receiptNo: 'SBC-RCP-2606', studentId: 'stu-f4a-5', parentId: 'pa-05', amount: 25000, method: 'Orange Money', reference: 'OM-7741298', date: '2026-12-09', status: 'Confirmed' },
];

export const SEED_REPORT_BATCHES: ReportClassBatch[] = [
  { classId: 'cls-f4a', term: 1, status: 'Reviewed by administration', generatedAt: '2026-12-17' },
  { classId: 'cls-f4s', term: 1, status: 'Not generated' },
];

export const REVENUE_BY_SECTION_DATA = [
  { month: 'Sep', secondary: 18500000, primary: 8200000, nursery: 3100000 },
  { month: 'Oct', secondary: 9400000, primary: 4100000, nursery: 1800000 },
  { month: 'Nov', secondary: 6200000, primary: 2900000, nursery: 1200000 },
  { month: 'Dec', secondary: 11800000, primary: 5200000, nursery: 2100000 },
];

export const PASS_RATE_BY_CLASS_DATA = [
  { className: 'Form 1', passRate: 78 },
  { className: 'Form 2', passRate: 74 },
  { className: 'Form 3', passRate: 69 },
  { className: 'F4 Arts', passRate: 81 },
  { className: 'F4 Sci', passRate: 84 },
  { className: 'F5 Sci', passRate: 79 },
  { className: 'L. Sixth', passRate: 88 },
];

export const ABSENCES_BY_CLASS_DATA = [
  { className: 'Form 1', periods: 14 },
  { className: 'Form 2', periods: 18 },
  { className: 'Form 3', periods: 22 },
  { className: 'F4 Arts', periods: 18 },
  { className: 'F4 Sci', periods: 11 },
  { className: 'F5 Sci', periods: 9 },
  { className: 'L. Sixth', periods: 6 },
];
