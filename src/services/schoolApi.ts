import type {
  ClassRoom,
  ParentAccount,
  RoleDefinition,
  School,
  StaffMember,
  Student,
  Subject,
} from '@/types/domain';
import { normalizeCmPhone, phoneDigits } from '@/lib/format';
import { isSupabaseConfigured, supabase } from '@/lib/supabaseClient';
import { db, delay } from '@/services/mock/db';
import { DEFAULT_TIMETABLE } from '@/services/mock/seed';

export const schoolService = {
  async getActiveSchool(): Promise<School> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase.from('schools').select('*').limit(1).maybeSingle();
      if (data) {
        return {
          ...structuredClone(db.schools[0]),
          id: data.id,
          name: data.name,
          shortName: data.short_name || data.name,
          subtitle: data.subtitle,
          abbr: data.abbreviation,
          motto: data.motto,
          town: data.town,
          region: data.region,
          status: data.status,
        };
      }
    }
    return delay(structuredClone(db.schools[0]));
  },
  async updateSchool(patch: Partial<School>): Promise<School> {
    db.schools[0] = { ...db.schools[0], ...patch, abbr: db.schools[0].abbr };
    if (isSupabaseConfigured && supabase) {
      await supabase
        .from('schools')
        .update({
          name: db.schools[0].name,
          short_name: db.schools[0].shortName,
          subtitle: db.schools[0].subtitle,
          motto: db.schools[0].motto,
          town: db.schools[0].town,
          region: db.schools[0].region,
        })
        .eq('id', db.schools[0].id);
    }
    return delay(structuredClone(db.schools[0]), 90);
  },
  listSchools(): Promise<School[]> {
    return delay(structuredClone(db.schools));
  },
  isAbbrAvailable(abbr: string): boolean {
    const clean = abbr.trim().toUpperCase();
    if (clean.length < 2 || clean.length > 6) return false;
    return !db.schools.some((s) => s.abbr.toUpperCase() === clean);
  },
  createSchool(input: {
    name: string;
    abbr: string;
    town: string;
    region: string;
    principalName: string;
    principalPhone: string;
  }): Promise<School> {
    const abbr = input.abbr.trim().toUpperCase();
    const id = `sch-${Date.now()}`;
    const setupCode = `${abbr}-${Math.floor(1000 + Math.random() * 8999)}`;
    const newSchool: School = {
      id,
      name: input.name.trim(),
      shortName: input.name.trim().split(' ')[0] || abbr,
      subtitle: 'Bilingual College',
      abbr,
      town: input.town.trim(),
      region: input.region.trim(),
      motto: 'Integrity-Hard work-Excellence',
      palette: 'emerald',
      academicYear: '2026-2027',
      passMark: 10,
      minExamMark: 9,
      caWeight: 0.2,
      examWeight: 0.8,
      scheduledHoursPerTerm: 672,
      extraPeriodRule: 'above_contract',
      extraPeriodDefaultRate: 2500,
      header: {
        enCountry: 'REPUBLIC OF CAMEROON',
        enMotto: 'Peace-Work-Fatherland',
        enRegion: `${input.region.trim().toUpperCase()} REGION`,
        enDelegation: 'DELEGATION OF SECONDARY EDUCATION',
        enDivisional: `DIVISIONAL DELEGATION OF ${input.town.trim().toUpperCase()}`,
        enSchoolName: input.name.trim().toUpperCase(),
        enPoBox: `100 ${input.town.trim()}`,
        frCountry: 'RÉPUBLIQUE DU CAMEROUN',
        frMotto: 'Paix-Travail-Patrie',
        frRegion: `RÉGION DU ${input.region.trim().toUpperCase()}`,
        frDelegation: 'DÉLÉGATION DES ENSEIGNEMENTS SECONDAIRES',
        frDivisional: `DÉLÉGATION DÉPARTEMENTALE DE ${input.town.trim().toUpperCase()}`,
        frSchoolName: input.name.trim().toUpperCase(),
        frPoBox: `100 ${input.town.trim()}`,
        email: `contact@${abbr.toLowerCase()}.cm`,
        matricule: `2CM${abbr}0001029`,
      },
      idFormats: {
        staffPrefix: `${abbr}-ST-`,
        parentPrefix: `${abbr}-PA-`,
        sponsorPrefix: `${abbr}-SP-`,
        studentPrefix: `${abbr}-26-`,
      },
      timetable: structuredClone(DEFAULT_TIMETABLE),
      sectionsEnabled: ['secondary'],
      status: 'setup',
      createdAt: '2026-12-17',
      principalName: input.principalName.trim(),
      principalPhone: normalizeCmPhone(input.principalPhone),
      setupCode,
      studentCount: 0,
      staffCount: 1,
    };
    db.schools.push(newSchool);
    return delay(structuredClone(newSchool), 150);
  },
  resetPrincipalPin(schoolId: string): Promise<string> {
    const s = db.schools.find((x) => x.id === schoolId);
    const code = `${s?.abbr ?? 'SCH'}-${Math.floor(1000 + Math.random() * 8999)}`;
    if (s) s.setupCode = code;
    return delay(code, 120);
  },
};

export const directoryService = {
  listClasses(): Promise<ClassRoom[]> {
    return delay(structuredClone(db.classes));
  },
  listSubjects(): Promise<Subject[]> {
    return delay(structuredClone(db.subjects));
  },
  listStaff(): Promise<StaffMember[]> {
    return delay(structuredClone(db.staff));
  },
  getStaff(id: string): Promise<StaffMember | undefined> {
    return delay(structuredClone(db.staff.find((s) => s.id === id)));
  },
  createStaff(input: Omit<StaffMember, 'id' | 'code' | 'schoolId' | 'activated' | 'status' | 'joinedOn'>): Promise<StaffMember> {
    const isSponsor = input.roles.includes('sponsor') || input.roles.includes('treasury');
    const prefix = isSponsor ? db.schools[0].idFormats.sponsorPrefix : db.schools[0].idFormats.staffPrefix;
    const seq = String(db.staff.length + 1).padStart(4, '0');
    const member: StaffMember = {
      ...input,
      id: `st-${Date.now()}`,
      schoolId: db.schools[0].id,
      code: `${prefix}${seq}`,
      phone: normalizeCmPhone(input.phone),
      activated: false,
      status: 'Active',
      joinedOn: '2026-12-17',
    };
    db.staff.unshift(member);
    return delay(structuredClone(member), 140);
  },
  updateStaff(id: string, patch: Partial<StaffMember>): Promise<StaffMember | undefined> {
    const idx = db.staff.findIndex((s) => s.id === id);
    if (idx === -1) return delay(undefined);
    db.staff[idx] = { ...db.staff[idx], ...patch };
    return delay(structuredClone(db.staff[idx]), 100);
  },
  listRoles(): Promise<RoleDefinition[]> {
    return delay(structuredClone(db.roles));
  },
  updateRole(id: string, patch: Partial<RoleDefinition>): Promise<RoleDefinition[]> {
    const idx = db.roles.findIndex((r) => r.id === id);
    if (idx !== -1) db.roles[idx] = { ...db.roles[idx], ...patch };
    return delay(structuredClone(db.roles), 90);
  },
  createCustomRole(label: string, description: string): Promise<RoleDefinition[]> {
    db.roles.push({
      id: `rol-custom-${Date.now()}`,
      key: label.toLowerCase().replace(/\s+/g, '_'),
      label,
      description,
      isCustom: true,
      permissions: {
        marks: { view: false, edit: false, approve: false },
        attendance: { view: true, edit: false, approve: false },
        lessons: { view: false, edit: false, approve: false },
        reportCards: { view: false, edit: false, approve: false },
        students: { view: true, edit: false, approve: false },
        staff: { view: false, edit: false, approve: false },
        fees: { view: false, edit: false, approve: false },
        payroll: { view: false, edit: false, approve: false },
        settings: { view: false, edit: false, approve: false },
      },
    });
    return delay(structuredClone(db.roles), 110);
  },
  listStudents(): Promise<Student[]> {
    return delay(structuredClone(db.students));
  },
  listParents(): Promise<ParentAccount[]> {
    return delay(structuredClone(db.parents));
  },
  findParentByPhone(phone: string): { parent: ParentAccount; childCount: number } | null {
    const target = phoneDigits(phone);
    if (target.length < 6) return null;
    const parent = db.parents.find((p) => phoneDigits(p.phone) === target);
    if (!parent) return null;
    const childCount = db.students.filter((s) => s.parentId === parent.id).length;
    return { parent: structuredClone(parent), childCount };
  },
  registerStudent(input: {
    fullName: string;
    dob: string;
    pob: string;
    gender: 'M' | 'F';
    classId: string;
    registeredOn: string;
    govMatricule: string;
    previousSchool: string;
    previousAverage: number | null;
    parentName: string;
    parentPhone: string;
    address: string;
  }): Promise<{ student: Student; parent: ParentAccount; isNewParent: boolean }> {
    const normalizedPhone = normalizeCmPhone(input.parentPhone);
    const digits = phoneDigits(normalizedPhone);
    let parent = db.parents.find((p) => phoneDigits(p.phone) === digits);
    let isNewParent = false;

    if (!parent) {
      isNewParent = true;
      const pSeq = String(db.parents.length + 1).padStart(4, '0');
      parent = {
        id: `pa-${Date.now()}`,
        schoolId: db.schools[0].id,
        code: `${db.schools[0].idFormats.parentPrefix}${pSeq}`,
        fullName: input.parentName.trim(),
        phone: normalizedPhone,
        address: input.address.trim(),
        activated: false,
        status: 'Invitation pending',
      };
      db.parents.unshift(parent);
    }

    const sSeq = String(db.students.length + 1).padStart(4, '0');
    const student: Student = {
      id: `stu-${Date.now()}`,
      schoolId: db.schools[0].id,
      matricule: `${db.schools[0].idFormats.studentPrefix}${sSeq}`,
      fullName: input.fullName.trim(),
      dob: input.dob,
      pob: input.pob.trim(),
      gender: input.gender,
      classId: input.classId,
      registeredOn: input.registeredOn,
      govMatricule: input.govMatricule.trim(),
      previousSchool: input.previousSchool.trim(),
      previousAverage: input.previousAverage,
      parentId: parent.id,
      address: input.address.trim(),
      status: 'Active',
    };
    db.students.unshift(student);

    // Also create default fee installments for the new student
    const cls = db.classes.find((c) => c.id === input.classId) ?? db.classes[0];
    const t1 = Math.round(cls.annualFee * 0.4);
    const t2 = Math.round(cls.annualFee * 0.35);
    const t3 = cls.annualFee - t1 - t2;
    db.installments.push(
      { id: `ins-${student.id}-1`, schoolId: student.schoolId, studentId: student.id, label: '1st Installment (Registration & Term 1)', dueDate: '2026-09-30', amount: t1, paidAmount: 0, status: 'Overdue' },
      { id: `ins-${student.id}-2`, schoolId: student.schoolId, studentId: student.id, label: '2nd Installment (Term 2)', dueDate: '2026-12-10', amount: t2, paidAmount: 0, status: 'Upcoming' },
      { id: `ins-${student.id}-3`, schoolId: student.schoolId, studentId: student.id, label: '3rd Installment (Term 3)', dueDate: '2027-03-15', amount: t3, paidAmount: 0, status: 'Upcoming' }
    );

    return delay({ student: structuredClone(student), parent: structuredClone(parent), isNewParent }, 150);
  },
};
