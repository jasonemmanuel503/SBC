export type PaletteKey = 'emerald' | 'navy' | 'burgundy' | 'indigo';

export type SectionKey = 'secondary' | 'primary' | 'nursery';

export type RoleKey =
  | 'principal'
  | 'vp'
  | 'dm'
  | 'adm'
  | 'secretary'
  | 'accountant'
  | 'teacher'
  | 'sponsor'
  | 'treasury'
  | 'parent'
  | 'platform';

export type LanguageCode = 'en' | 'fr';

export type SubjectGroupKey = 'languages' | 'sciences' | 'social' | 'personal';

export interface PalettePreset {
  key: PaletteKey;
  label: string;
  p: string;
  p2: string;
  tint: string;
  tint2: string;
}

export interface OfficialHeaderConfig {
  enCountry: string;
  enMotto: string;
  enRegion: string;
  enDelegation: string;
  enDivisional: string;
  enSchoolName: string;
  enPoBox: string;
  frCountry: string;
  frMotto: string;
  frRegion: string;
  frDelegation: string;
  frDivisional: string;
  frSchoolName: string;
  frPoBox: string;
  email: string;
  matricule: string;
}

export interface PeriodSlot {
  id: string;
  code: string;
  label: string;
  start: string;
  end: string;
  isBreak?: boolean;
}

export interface IdFormatsConfig {
  staffPrefix: string;
  parentPrefix: string;
  sponsorPrefix: string;
  studentPrefix: string;
}

export interface AcademicPolicyConfig {
  gradeELabel: string; // Current default: 'Fair' (pending VP confirmation)
  cbaLabels: {
    excellent: string;
    acquired: string;
    nearlyAcquired: string;
    notAcquired: string;
  };
  reportPublishRoles: Array<'principal' | 'vp'>;
  payRateApprovalScope: 'payroll_only' | 'payroll_and_rates';
  examAbsentDisplay: 'excluded' | 'zero';
  scheduledHoursByLevel: Record<string, number>;
  annualPromotionThreshold: number;
  primaryHeader: {
    enDelegation: string;
    frDelegation: string;
    enSchoolName: string;
    frSchoolName: string;
  };
  nurseryHeader: {
    enDelegation: string;
    frDelegation: string;
    enSchoolName: string;
    frSchoolName: string;
  };
}

export interface School {
  id: string;
  name: string;
  shortName: string;
  subtitle: string;
  abbr: string;
  town: string;
  region: string;
  motto: string;
  logoDataUrl?: string;
  palette: PaletteKey;
  academicYear: string;
  passMark: number;
  minExamMark: number;
  caWeight: number;
  examWeight: number;
  scheduledHoursPerTerm: number;
  backdatingWindowDays?: number;
  extraPeriodRule: 'above_contract' | 'always' | 'never';
  extraPeriodDefaultRate: number;
  header: OfficialHeaderConfig;
  policy?: AcademicPolicyConfig;
  idFormats: IdFormatsConfig;
  timetable: PeriodSlot[];
  sectionsEnabled: SectionKey[];
  status: 'active' | 'setup' | 'suspended';
  createdAt: string;
  principalName: string;
  principalPhone: string;
  setupCode?: string;
  studentCount?: number;
  staffCount?: number;
}

export interface Subject {
  id: string;
  schoolId: string;
  name: string;
  abbr: string;
  group: SubjectGroupKey;
  defaultCoef: number;
}

export interface ClassRoom {
  id: string;
  schoolId: string;
  section: SectionKey;
  name: string;
  levelGroup: string; // e.g. 'Form 4' for combined ranking
  classMasterId: string;
  capacity: number;
  termFee: number;
  annualFee: number;
  subjectCoefs: Record<string, number>;
}

export interface ParentAccount {
  id: string;
  schoolId: string;
  code: string; // SBC-PA-0001
  fullName: string;
  phone: string; // +237 ...
  address: string;
  activated: boolean;
  status: 'Active' | 'Invitation pending';
}

export interface Student {
  id: string;
  schoolId: string;
  matricule: string; // SBC-26-0001
  fullName: string;
  dob: string; // YYYY-MM-DD
  pob: string;
  gender: 'M' | 'F';
  classId: string;
  registeredOn: string;
  govMatricule: string;
  previousSchool: string;
  previousAverage: number | null;
  parentId: string;
  address: string;
  status: 'Active' | 'Transferred' | 'Graduated';
}

export interface StaffDocument {
  id: string;
  name: string;
  type: 'ID Card' | 'CV' | 'Certificate' | 'Contract' | 'Other';
  uploadedAt: string;
  sizeLabel: string;
}

export interface TeacherAssignment {
  classId: string;
  subjectId: string;
  periodsPerWeek: number;
}

export interface StaffMember {
  id: string;
  schoolId: string;
  code: string; // SBC-ST-0001 or SBC-SP-0001
  fullName: string;
  phone: string;
  email: string;
  roles: RoleKey[];
  contractType: 'Permanent' | 'Part-time' | 'Admin' | 'Sponsor';
  qualification: string;
  subjectIds: string[];
  assignments: TeacherAssignment[];
  rateCardId?: string;
  overrideBaseSalary?: number | null;
  overridePeriodRate?: number | null;
  overrideExtraRate?: number | null;
  photoDataUrl?: string;
  documents: StaffDocument[];
  activated: boolean;
  status: 'Active' | 'On leave' | 'Suspended';
  joinedOn: string;
  classMasterOf?: string;
  monthlyContractPeriods?: number;
}

export interface PermissionSet {
  view: boolean;
  edit: boolean;
  approve: boolean;
}

export interface RoleDefinition {
  id: string;
  key: RoleKey | string;
  label: string;
  isCustom?: boolean;
  description: string;
  permissions: {
    marks: PermissionSet;
    attendance: PermissionSet;
    lessons: PermissionSet;
    reportCards: PermissionSet;
    students: PermissionSet;
    staff: PermissionSet;
    fees: PermissionSet;
    payroll: PermissionSet;
    settings: PermissionSet;
  };
}

export interface MarkEntry {
  studentId: string;
  ca: number | null;
  exam: number | null;
  examAbsent: boolean;
}

export interface MarkSheet {
  id: string;
  schoolId: string;
  classId: string;
  subjectId: string;
  teacherId: string;
  evaluation: 1 | 2 | 3 | 4 | 5 | 6;
  term: 1 | 2 | 3;
  status: 'Draft' | 'Sent to VP' | 'Sent to Principal' | 'Locked';
  updatedAt: string;
  submittedAt?: string;
  forwardedAt?: string;
  publishedAt?: string;
  publishedBy?: string;
  version?: number;
  entries: MarkEntry[];
}

export interface MarkSheetVersion {
  id: string;
  sheetId: string;
  version: number;
  submittedBy: string;
  submittedByName: string;
  sentAt: string;
  entries: MarkEntry[];
}

export interface CoveredSection {
  id: string;
  subtitle: string;
  notes: string;
}

export interface LessonLog {
  id: string;
  schoolId: string;
  teacherId: string;
  classId: string;
  subjectId: string;
  date: string; // YYYY-MM-DD
  periodCodes: string[];
  title: string;
  objectives: string;
  covered: CoveredSection[];
  status: 'Saved' | 'Sent';
  edited: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LessonSubmission {
  id: string;
  schoolId: string;
  teacherId: string;
  teacherName: string;
  qualification: string;
  periodMonth: string;
  lessonIds: string[];
  lessonCount: number;
  totalPeriods: number;
  sentAt: string;
}

export interface LessonVerification {
  lessonId: string;
  status: 'Verified' | 'Flagged';
  note: string;
  verifiedBy: string;
  verifiedAt: string;
}

export interface AttendanceRecord {
  studentId: string;
  present: boolean;
}

export interface AttendanceSession {
  id: string;
  schoolId: string;
  teacherId: string;
  classId: string;
  subjectId: string;
  date: string;
  periodCodes: string[];
  markedAt: string;
  records: AttendanceRecord[];
}

export interface AbsenceEntry {
  id: string;
  schoolId: string;
  studentId: string;
  classId: string;
  date: string;
  periodCodes: string[];
  periodsCount: number;
  subjectId: string;
  teacherId: string;
  justified: boolean;
  reason?: string;
}

export interface LateArrival {
  id: string;
  schoolId: string;
  studentId: string;
  classId: string;
  date: string;
  minutes: number;
  reason?: string;
}

export interface DisciplineRemark {
  id: string;
  schoolId: string;
  studentId: string;
  classId: string;
  date: string;
  category: 'Warning' | 'Merit' | 'Conduct' | 'Parent call';
  note: string;
  recordedBy: string;
}

export interface RateCard {
  id: string;
  schoolId: string;
  name: string;
  contractType: 'Permanent' | 'Part-time';
  baseSalary: number;
  periodRate: number;
  extraPeriodRate: number;
  contractPeriodsPerMonth: number;
  description: string;
}

export interface PayrollLine {
  id: string;
  schoolId: string;
  staffId: string;
  month: string; // YYYY-MM
  baseSalary: number;
  periodsTaught: number;
  contractPeriods: number;
  extraPeriods: number;
  extraPeriodRate: number;
  extraPay: number;
  grossTotal: number;
  deductions: number;
  netPay: number;
  status: 'Draft' | 'Verified' | 'Awaiting approval' | 'Approved' | 'Paid';
}

export interface FeeInstallment {
  id: string;
  schoolId: string;
  studentId: string;
  label: string;
  dueDate: string;
  amount: number;
  paidAmount: number;
  status: 'Paid' | 'Partial' | 'Upcoming' | 'Overdue';
}

export interface PaymentRecord {
  id: string;
  schoolId: string;
  receiptNo: string;
  studentId: string;
  parentId: string;
  amount: number;
  method: 'Futura Pay' | 'MTN MoMo' | 'Orange Money' | 'Cash' | 'Bank Transfer';
  reference: string;
  proofRef?: string;
  date: string;
  status: 'Confirmed' | 'Pending' | 'Failed';
  recordedBy?: string;
}

export interface ParentPreferences {
  parentId: string;
  language: LanguageCode;
  whatsappOptOut: boolean;
  updatedAt: string;
}

export type ReportTemplateId = 'classic' | 'modern-emerald' | 'print-saver' | 'departments' | 'elegant-serif';

export type RowHeightKey = 'compact' | 'normal' | 'relaxed';

export interface ReportCardCustomization {
  templateId: ReportTemplateId;
  accentOverride: string | null; // null = template default
  rowHeight: RowHeightKey;
  showEvaluationSummary: boolean;
  showAttendance: boolean;
  showObservations: boolean;
  showQr: boolean;
  showTeacherColumn: boolean;
  showRemarkColumn: boolean;
}

export type ReportWorkflowStatus =
  | 'Not generated'
  | 'Generated'
  | 'Reviewed by administration'
  | 'With class master'
  | 'Approved'
  | 'Printed';

export interface CompiledSubjectLine {
  subjectId: string;
  subjectName: string;
  group: SubjectGroupKey;
  coef: number;
  teacherName: string;
  ca1: number | null;
  ex1: number | null;
  ex1Absent: boolean;
  ca2: number | null;
  ex2: number | null;
  ex2Absent: boolean;
  avg: number;
  points: number;
  grade: string;
  remark: string;
  rank: number;
}

export interface CompiledGroupSummary {
  group: SubjectGroupKey;
  label: string;
  avg: number;
  coef: number;
  total: number;
  lines: CompiledSubjectLine[];
}

export interface CompiledReportCard {
  id: string;
  reportNo: string;
  schoolId: string;
  classId: string;
  className: string;
  levelGroup: string;
  combinedClassesLabel: string;
  studentId: string;
  studentName: string;
  studentMatricule: string;
  govMatricule: string;
  dob: string;
  pob: string;
  enrolment: number;
  classMasterName: string;
  term: 1 | 2 | 3;
  academicYear: string;
  generatedDate: string;
  groups: CompiledGroupSummary[];
  totalCoef: number;
  totalPoints: number;
  termAvg: number;
  overallGrade: string;
  overallRemark: string;
  classRank: number;
  combinedRank: number;
  combinedTotal: number;
  classHighest: number;
  classAverage: number;
  classLowest: number;
  evalSummary: {
    eva1Ca: number;
    eva1Exam: number;
    eva2Ca: number;
    eva2Exam: number;
    term: number;
  };
  attendance: {
    absencesHours: number;
    justifiedHours: number;
    unjustifiedHours: number;
    assiduityPct: number;
    lateCount: number;
    lateMinutes: number;
  };
  classMasterObservation: string;
  principalObservation: string;
  status: ReportWorkflowStatus;
}

export interface ReportClassBatch {
  classId: string;
  term: 1 | 2 | 3;
  status: ReportWorkflowStatus;
  generatedAt?: string;
}

export interface AnnualSubjectLine {
  subjectId: string;
  subjectName: string;
  group: SubjectGroupKey;
  coef: number;
  term1Avg: number;
  term2Avg: number;
  term3Avg: number;
  annualAvg: number;
  points: number;
  grade: string;
  remark: string;
}

export interface CompiledAnnualReportCard {
  id: string;
  reportNo: string;
  studentId: string;
  studentName: string;
  studentMatricule: string;
  govMatricule: string;
  dob: string;
  pob: string;
  className: string;
  levelGroup: string;
  enrolment: number;
  classMasterName: string;
  academicYear: string;
  lines: AnnualSubjectLine[];
  groups: Array<{
    group: SubjectGroupKey;
    label: string;
    coef: number;
    total: number;
    avg: number;
    lines: AnnualSubjectLine[];
  }>;
  term1Avg: number;
  term2Avg: number;
  term3Avg: number;
  annualAvg: number;
  totalCoef: number;
  totalPoints: number;
  overallGrade: string;
  overallRemark: string;
  classRank: number;
  combinedRank: number;
  combinedTotal: number;
  classHighest: number;
  classAverage: number;
  classLowest: number;
  absencesHours: number;
  justifiedHours: number;
  unjustifiedHours: number;
  assiduityPct: number;
  promotionDecision: 'Promoted to next class' | 'Repeat class' | 'Under council review';
  classMasterObservation: string;
  principalObservation: string;
}

export interface DemoAccount {
  id: string;
  label: string;
  role: RoleKey;
  userId: string;
  name: string;
  phone: string;
  pin: string;
  code: string;
  initials: string;
}

export interface AppSession {
  userId: string;
  fullName: string;
  phone: string;
  code: string;
  roles: RoleKey[];
  activeRole: RoleKey;
  activeSection: SectionKey;
  initials: string;
  schoolId: string;
}

export type SmsProviderId = 'nexah' | 'mboasms' | 'africas_talking';

export type AnnouncementAudience = 'all' | 'staff' | 'parents' | 'class';

export type AnnouncementChannel = 'in_app' | 'sms';

export interface AnnouncementRecord {
  id: string;
  schoolId: string;
  title: string;
  body: string;
  audience: AnnouncementAudience;
  classId?: string;
  language: 'en' | 'fr' | 'bilingual';
  channels: AnnouncementChannel[];
  smsProvider?: SmsProviderId | null;
  smsStatus: 'sent' | 'partial' | 'queued_offline' | 'in_app_only' | 'failed';
  smsSegments: number;
  smsEncoding?: 'GSM-7' | 'UCS-2';
  recipientCount: number;
  authorName: string;
  createdAt: string;
}

