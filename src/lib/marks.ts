import type {
  AbsenceEntry,
  ClassRoom,
  CompiledGroupSummary,
  CompiledReportCard,
  CompiledSubjectLine,
  LateArrival,
  MarkSheet,
  School,
  StaffMember,
  Student,
  Subject,
  SubjectGroupKey,
} from '@/types/domain';
import { formatDateShort, PERIOD_HOURS } from '@/lib/format';

export const SUBJECT_GROUP_ORDER: SubjectGroupKey[] = ['languages', 'sciences', 'social', 'personal'];

export const SUBJECT_GROUP_LABELS: Record<SubjectGroupKey, { en: string; fr: string }> = {
  languages: { en: 'Languages', fr: 'Langues' },
  sciences: { en: 'Sciences and Technology', fr: 'Sciences et Technologie' },
  social: { en: 'Social Sciences', fr: 'Sciences Sociales' },
  personal: { en: 'Personal Development', fr: 'Développement Personnel' },
};

export interface GradeInfo {
  letter: string;
  remark: string;
  band: 'green' | 'gold' | 'orange' | 'red';
  acquired: string;
}

export function getGradeInfo(avg: number): GradeInfo {
  if (avg >= 18) return { letter: 'A', remark: 'Excellent', band: 'green', acquired: 'Excellent' };
  if (avg >= 16) return { letter: 'B', remark: 'Very good', band: 'green', acquired: 'Excellent' };
  if (avg >= 14) return { letter: 'C', remark: 'Good', band: 'gold', acquired: 'Acquired' };
  if (avg >= 12) return { letter: 'D', remark: 'Satisfactory', band: 'orange', acquired: 'Nearly acquired' };
  if (avg >= 10) return { letter: 'E', remark: 'Fair', band: 'orange', acquired: 'Nearly acquired' };
  return { letter: 'F', remark: 'Below avg.', band: 'red', acquired: 'Not acquired' };
}

export function getMarkTintStyle(score: number | null): { bg: string; border: string; text: string } | null {
  if (score === null || Number.isNaN(score)) return null;
  if (score >= 15) return { bg: 'var(--g-grn-bg)', border: 'var(--g-grn-bd)', text: 'var(--g-grn-tx)' };
  if (score >= 13) return { bg: 'var(--g-gld-bg)', border: 'var(--g-gld-bd)', text: 'var(--g-gld-tx)' };
  if (score >= 10) return { bg: 'var(--g-org-bg)', border: 'var(--g-org-bd)', text: 'var(--g-org-tx)' };
  return { bg: 'var(--g-red-bg)', border: 'var(--g-red-bd)', text: 'var(--g-red-tx)' };
}

export function calcEvalAvg(
  ca: number | null,
  exam: number | null,
  examAbsent: boolean,
  caWeight = 0.2,
  examWeight = 0.8
): number | null {
  if (examAbsent || ca === null || exam === null) return null;
  return Number((ca * caWeight + exam * examWeight).toFixed(2));
}

export function calcSheetStats(
  sheet: MarkSheet,
  students: Student[],
  passMark = 10,
  minExam = 9
) {
  const registered = students.length;
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const absentNames: string[] = [];
  const validAvgs: number[] = [];
  let passed = 0;

  for (const row of sheet.entries) {
    if (!studentMap.has(row.studentId)) continue;
    if (row.examAbsent) {
      absentNames.push(studentMap.get(row.studentId)?.fullName ?? row.studentId);
      continue;
    }
    const avg = calcEvalAvg(row.ca, row.exam, row.examAbsent);
    if (avg !== null) {
      validAvgs.push(avg);
      if (avg >= passMark && (row.exam ?? 0) >= minExam) passed += 1;
    }
  }

  const present = Math.max(0, registered - absentNames.length);
  const classAvg = validAvgs.length ? validAvgs.reduce((a, b) => a + b, 0) / validAvgs.length : 0;
  const passRate = validAvgs.length ? (passed / validAvgs.length) * 100 : 0;
  const highest = validAvgs.length ? Math.max(...validAvgs) : 0;
  const lowest = validAvgs.length ? Math.min(...validAvgs) : 0;

  return {
    registered,
    present,
    absentCount: absentNames.length,
    absentNames,
    classAvg: Number(classAvg.toFixed(2)),
    passRate: Number(passRate.toFixed(1)),
    passed,
    evaluated: validAvgs.length,
    highest: Number(highest.toFixed(2)),
    lowest: Number(lowest.toFixed(2)),
  };
}

function round2(n: number): number {
  return Number(n.toFixed(2));
}

function calcRanks(values: Map<string, number>): Map<string, number> {
  const sorted = [...values.entries()].sort((a, b) => b[1] - a[1]);
  const ranks = new Map<string, number>();
  sorted.forEach(([id, val], i) => {
    if (i > 0 && val === sorted[i - 1][1]) {
      ranks.set(id, ranks.get(sorted[i - 1][0]) ?? i + 1);
    } else {
      ranks.set(id, i + 1);
    }
  });
  return ranks;
}

export function compileClassReportCards(params: {
  school: School;
  cls: ClassRoom;
  allClasses: ClassRoom[];
  students: Student[];
  allStudents: Student[];
  subjects: Subject[];
  staff: StaffMember[];
  sheets: MarkSheet[];
  absences: AbsenceEntry[];
  lateArrivals: LateArrival[];
  term: 1 | 2 | 3;
  observations: Record<string, { cm: string; pr: string }>;
  status: CompiledReportCard['status'];
}): CompiledReportCard[] {
  const {
    school,
    cls,
    allClasses,
    students,
    allStudents,
    subjects,
    staff,
    sheets,
    absences,
    lateArrivals,
    term,
    observations,
    status,
  } = params;

  const eval1 = (term - 1) * 2 + 1;
  const eval2 = eval1 + 1;
  const staffMap = new Map(staff.map((m) => [m.id, m]));
  const classMaster = staffMap.get(cls.classMasterId);
  const classSubjectIds = Object.keys(cls.subjectCoefs);
  const classSubjects = subjects.filter((s) => classSubjectIds.includes(s.id));

  const getShortTeacherName = (teacherId: string | undefined): string => {
    const t = teacherId ? staffMap.get(teacherId) : undefined;
    if (!t) return 'Staff';
    const parts = t.fullName.split(' ');
    const surname = parts[0];
    const prefix = t.id.endsWith('2') || t.id.endsWith('4') || t.id.endsWith('6') || t.id.endsWith('8') ? 'Mrs.' : 'Mr.';
    return `${prefix} ${surname}`;
  };

  // Compute student averages across all classes in same levelGroup for combined ranking
  const siblingClasses = allClasses.filter((c) => c.levelGroup === cls.levelGroup && c.section === cls.section);
  const combinedLabel = siblingClasses.map((c) => c.name).join(' + ');

  const computeStudentAvgForClass = (targetCls: ClassRoom, targetStudents: Student[]) => {
    const subjectIds = Object.keys(targetCls.subjectCoefs);
    const totalCoef = subjectIds.reduce((sum, sid) => sum + (targetCls.subjectCoefs[sid] || 0), 0);
    const map = new Map<string, number>();

    for (const st of targetStudents) {
      let pts = 0;
      for (const sid of subjectIds) {
        const coef = targetCls.subjectCoefs[sid] || 0;
        const s1 = sheets.find((m) => m.classId === targetCls.id && m.subjectId === sid && m.evaluation === eval1);
        const s2 = sheets.find((m) => m.classId === targetCls.id && m.subjectId === sid && m.evaluation === eval2);
        const r1 = s1?.entries.find((e) => e.studentId === st.id);
        const r2 = s2?.entries.find((e) => e.studentId === st.id);
        const a1 = r1 ? calcEvalAvg(r1.ca, r1.exam, r1.examAbsent, school.caWeight, school.examWeight) : null;
        const a2 = r2 ? calcEvalAvg(r2.ca, r2.exam, r2.examAbsent, school.caWeight, school.examWeight) : null;
        const avg = a1 !== null && a2 !== null ? (a1 + a2) / 2 : a1 ?? a2 ?? 0;
        pts += avg * coef;
      }
      map.set(st.id, totalCoef > 0 ? round2(pts / totalCoef) : 0);
    }
    return map;
  };

  const ownAvgs = computeStudentAvgForClass(cls, students);
  const ownRanks = calcRanks(ownAvgs);
  const ownAvgValues = [...ownAvgs.values()];
  const classHighest = ownAvgValues.length ? Math.max(...ownAvgValues) : 0;
  const classLowest = ownAvgValues.length ? Math.min(...ownAvgValues) : 0;
  const classAverage = ownAvgValues.length
    ? round2(ownAvgValues.reduce((a, b) => a + b, 0) / ownAvgValues.length)
    : 0;

  const combinedAvgs = new Map<string, number>();
  for (const sc of siblingClasses) {
    const scStudents = allStudents.filter((s) => s.classId === sc.id);
    const avgs = computeStudentAvgForClass(sc, scStudents);
    avgs.forEach((v, k) => combinedAvgs.set(k, v));
  }
  const combinedRanks = calcRanks(combinedAvgs);

  // Precompute subject ranks within class
  const subjectRanks = new Map<string, Map<string, number>>();
  for (const subj of classSubjects) {
    const scoreMap = new Map<string, number>();
    const s1 = sheets.find((m) => m.classId === cls.id && m.subjectId === subj.id && m.evaluation === eval1);
    const s2 = sheets.find((m) => m.classId === cls.id && m.subjectId === subj.id && m.evaluation === eval2);
    for (const st of students) {
      const r1 = s1?.entries.find((e) => e.studentId === st.id);
      const r2 = s2?.entries.find((e) => e.studentId === st.id);
      const a1 = r1 ? calcEvalAvg(r1.ca, r1.exam, r1.examAbsent, school.caWeight, school.examWeight) : null;
      const a2 = r2 ? calcEvalAvg(r2.ca, r2.exam, r2.examAbsent, school.caWeight, school.examWeight) : null;
      const avg = a1 !== null && a2 !== null ? (a1 + a2) / 2 : a1 ?? a2 ?? 0;
      scoreMap.set(st.id, round2(avg));
    }
    subjectRanks.set(subj.id, calcRanks(scoreMap));
  }

  return students.map((st, idx) => {
    const lines: CompiledSubjectLine[] = [];
    let sumCa1 = 0;
    let sumEx1 = 0;
    let sumCa2 = 0;
    let sumEx2 = 0;
    let countCa1 = 0;
    let countEx1 = 0;
    let countCa2 = 0;
    let countEx2 = 0;

    for (const subj of classSubjects) {
      const coef = cls.subjectCoefs[subj.id] || subj.defaultCoef;
      const s1 = sheets.find((m) => m.classId === cls.id && m.subjectId === subj.id && m.evaluation === eval1);
      const s2 = sheets.find((m) => m.classId === cls.id && m.subjectId === subj.id && m.evaluation === eval2);
      const r1 = s1?.entries.find((e) => e.studentId === st.id);
      const r2 = s2?.entries.find((e) => e.studentId === st.id);
      const ca1 = r1?.ca ?? null;
      const ex1 = r1?.exam ?? null;
      const ca2 = r2?.ca ?? null;
      const ex2 = r2?.exam ?? null;
      if (ca1 !== null) { sumCa1 += ca1; countCa1 += 1; }
      if (ex1 !== null && !r1?.examAbsent) { sumEx1 += ex1; countEx1 += 1; }
      if (ca2 !== null) { sumCa2 += ca2; countCa2 += 1; }
      if (ex2 !== null && !r2?.examAbsent) { sumEx2 += ex2; countEx2 += 1; }

      const a1 = r1 ? calcEvalAvg(ca1, ex1, r1.examAbsent, school.caWeight, school.examWeight) : null;
      const a2 = r2 ? calcEvalAvg(ca2, ex2, r2.examAbsent, school.caWeight, school.examWeight) : null;
      const avg = round2(a1 !== null && a2 !== null ? (a1 + a2) / 2 : a1 ?? a2 ?? 0);
      const points = round2(avg * coef);
      const g = getGradeInfo(avg);
      lines.push({
        subjectId: subj.id,
        subjectName: subj.name,
        group: subj.group,
        coef,
        teacherName: getShortTeacherName(s1?.teacherId || s2?.teacherId),
        ca1,
        ex1,
        ex1Absent: r1?.examAbsent ?? false,
        ca2,
        ex2,
        ex2Absent: r2?.examAbsent ?? false,
        avg,
        points,
        grade: g.letter,
        remark: g.remark,
        rank: subjectRanks.get(subj.id)?.get(st.id) ?? 1,
      });
    }

    const groups: CompiledGroupSummary[] = SUBJECT_GROUP_ORDER.map((group) => {
      const gLines = lines.filter((l) => l.group === group);
      const gCoef = round2(gLines.reduce((s, l) => s + l.coef, 0));
      const gTotal = round2(gLines.reduce((s, l) => s + l.points, 0));
      const gAvg = gCoef > 0 ? round2(gTotal / gCoef) : 0;
      return {
        group,
        label: SUBJECT_GROUP_LABELS[group].en,
        avg: gAvg,
        coef: gCoef,
        total: gTotal,
        lines: gLines,
      };
    }).filter((g) => g.lines.length > 0);

    const totalCoef = round2(groups.reduce((s, g) => s + g.coef, 0));
    const totalPoints = round2(groups.reduce((s, g) => s + g.total, 0));
    const termAvg = totalCoef > 0 ? round2(totalPoints / totalCoef) : 0;
    const og = getGradeInfo(termAvg);

    const studentAbsences = absences.filter((a) => a.studentId === st.id);
    const totalAbsHours = round2(studentAbsences.reduce((s, a) => s + a.periodsCount * PERIOD_HOURS, 0));
    const justifiedHours = round2(
      studentAbsences.filter((a) => a.justified).reduce((s, a) => s + a.periodsCount * PERIOD_HOURS, 0)
    );
    const unjustifiedHours = round2(Math.max(0, totalAbsHours - justifiedHours));
    const scheduled = school.scheduledHoursPerTerm || 672;
    const assiduityPct = round2(((scheduled - totalAbsHours) / scheduled) * 100);
    const studentLates = lateArrivals.filter((l) => l.studentId === st.id);
    const lateMinutes = studentLates.reduce((s, l) => s + l.minutes, 0);

    const obs = observations[`${st.id}-${term}`] ?? { cm: '', pr: '' };
    const seq = String(idx + 1).padStart(4, '0');

    return {
      id: `rc-${cls.id}-t${term}-${st.id}`,
      reportNo: `${school.abbr}-RC-${term}-26-${seq}`,
      schoolId: school.id,
      classId: cls.id,
      className: cls.name,
      levelGroup: cls.levelGroup,
      combinedClassesLabel: combinedLabel,
      studentId: st.id,
      studentName: st.fullName.toUpperCase(),
      studentMatricule: st.matricule,
      govMatricule: st.govMatricule || '-',
      dob: formatDateShort(st.dob),
      pob: st.pob.toUpperCase(),
      enrolment: students.length,
      classMasterName: classMaster ? getShortTeacherName(classMaster.id) : 'Class master',
      term,
      academicYear: school.academicYear,
      generatedDate: '17/12/2026',
      groups,
      totalCoef,
      totalPoints,
      termAvg,
      overallGrade: og.letter,
      overallRemark: og.remark,
      classRank: ownRanks.get(st.id) ?? idx + 1,
      combinedRank: combinedRanks.get(st.id) ?? idx + 1,
      combinedTotal: combinedAvgs.size || students.length,
      classHighest,
      classAverage,
      classLowest,
      evalSummary: {
        eva1Ca: countCa1 ? round2(sumCa1 / countCa1) : 0,
        eva1Exam: countEx1 ? round2(sumEx1 / countEx1) : 0,
        eva2Ca: countCa2 ? round2(sumCa2 / countCa2) : 0,
        eva2Exam: countEx2 ? round2(sumEx2 / countEx2) : 0,
        term: termAvg,
      },
      attendance: {
        absencesHours: totalAbsHours,
        justifiedHours,
        unjustifiedHours,
        assiduityPct,
        lateCount: studentLates.length,
        lateMinutes,
      },
      classMasterObservation: obs.cm,
      principalObservation: obs.pr,
      status,
    };
  });
}
