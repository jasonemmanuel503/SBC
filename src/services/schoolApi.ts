import type {
  ClassRoom,
  ParentAccount,
  PeriodSlot,
  RoleDefinition,
  School,
  StaffMember,
  Student,
  Subject,
} from '@/types/domain';
import { normalizeCmPhone, phoneDigits } from '@/lib/format';
import { isSupabaseConfigured, supabase } from '@/lib/supabaseClient';
import { apiFetch } from '@/lib/apiClient';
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
  async createSchool(input: {
    name: string;
    abbr: string;
    town: string;
    region: string;
    principalName: string;
    principalPhone: string;
    sponsors?: { name: string; phone: string }[];
  }): Promise<School> {
    const abbr = input.abbr.trim().toUpperCase();
    let id = `sch-${Date.now()}`;
    let setupCode = `${abbr}-${Math.floor(1000 + Math.random() * 8999)}`;

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('create_tenant_school', {
        p_name: input.name.trim(),
        p_abbr: abbr,
        p_town: input.town.trim(),
        p_region: input.region.trim(),
        p_principal_name: input.principalName.trim(),
        p_principal_phone: normalizeCmPhone(input.principalPhone),
        p_sections: ['secondary'],
      });
      if (!error && data && typeof data === 'object' && !Array.isArray(data)) {
        const res = data as { school_id?: string; setup_code?: string };
        if (res.school_id) id = res.school_id;
        if (res.setup_code) setupCode = res.setup_code;
      } else if (error) {
        throw new Error(error.message);
      }
    }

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
      createdAt: new Date().toISOString().slice(0, 10),
      principalName: input.principalName.trim(),
      principalPhone: normalizeCmPhone(input.principalPhone),
      setupCode,
      studentCount: 0,
      staffCount: 1 + (input.sponsors?.length ?? 0),
    };
    db.schools.push(newSchool);
    return delay(structuredClone(newSchool), 120);
  },
  async resetPrincipalPin(schoolId: string): Promise<string> {
    const s = db.schools.find((x) => x.id === schoolId);
    let code = `${s?.abbr ?? 'SCH'}-${Math.floor(1000 + Math.random() * 8999)}`;
    if (s?.principalPhone) {
      const res = await apiFetch('/api/auth/activation-code', {
        method: 'POST',
        body: JSON.stringify({ phone: s.principalPhone }),
      }).catch(() => null);
      if (res?.ok) {
        const json = (await res.json().catch(() => null)) as { code?: string } | null;
        if (json?.code) code = `${s.abbr}-${json.code}`;
      }
    }
    if (s) s.setupCode = code;
    return delay(code, 90);
  },
  saveTimetablePeriod(period: PeriodSlot): Promise<PeriodSlot[]> {
    const list = db.schools[0].timetable;
    const idx = list.findIndex((p) => p.id === period.id);
    if (idx === -1) list.push(period);
    else list[idx] = period;
    return delay(structuredClone(list), 80);
  },
  deleteTimetablePeriod(id: string): Promise<PeriodSlot[]> {
    db.schools[0].timetable = db.schools[0].timetable.filter((p) => p.id !== id);
    return delay(structuredClone(db.schools[0].timetable), 80);
  },
};

export const directoryService = {
  listClasses(): Promise<ClassRoom[]> {
    return delay(structuredClone(db.classes));
  },
  createClass(input: Omit<ClassRoom, 'id' | 'schoolId'>): Promise<ClassRoom> {
    const cls: ClassRoom = {
      ...input,
      id: `cls-${Date.now()}`,
      schoolId: db.schools[0].id,
    };
    db.classes.push(cls);
    return delay(structuredClone(cls), 90);
  },
  updateClass(id: string, patch: Partial<ClassRoom>): Promise<ClassRoom | undefined> {
    const idx = db.classes.findIndex((c) => c.id === id);
    if (idx === -1) return delay(undefined);
    db.classes[idx] = { ...db.classes[idx], ...patch };
    return delay(structuredClone(db.classes[idx]), 90);
  },
  deleteClass(id: string): Promise<boolean> {
    const before = db.classes.length;
    db.classes = db.classes.filter((c) => c.id !== id);
    return delay(db.classes.length < before, 90);
  },
  listSubjects(): Promise<Subject[]> {
    return delay(structuredClone(db.subjects));
  },
  createSubject(input: Omit<Subject, 'id' | 'schoolId'>): Promise<Subject> {
    const subj: Subject = {
      ...input,
      id: `sub-${Date.now()}`,
      schoolId: db.schools[0].id,
    };
    db.subjects.push(subj);
    return delay(structuredClone(subj), 90);
  },
  updateSubject(id: string, patch: Partial<Subject>): Promise<Subject | undefined> {
    const idx = db.subjects.findIndex((s) => s.id === id);
    if (idx === -1) return delay(undefined);
    db.subjects[idx] = { ...db.subjects[idx], ...patch };
    return delay(structuredClone(db.subjects[idx]), 90);
  },
  deleteSubject(id: string): Promise<boolean> {
    const before = db.subjects.length;
    db.subjects = db.subjects.filter((s) => s.id !== id);
    return delay(db.subjects.length < before, 90);
  },
  assignTeacherToClassSubject(
    staffId: string,
    assignment: { subjectId: string; classId: string; periodsPerWeek: number }
  ): Promise<StaffMember | undefined> {
    const staff = db.staff.find((s) => s.id === staffId);
    if (!staff) return delay(undefined);
    const existing = staff.assignments.find(
      (a) => a.subjectId === assignment.subjectId && a.classId === assignment.classId
    );
    if (existing) {
      existing.periodsPerWeek = assignment.periodsPerWeek;
    } else {
      staff.assignments.push(assignment);
    }
    return delay(structuredClone(staff), 90);
  },
  listStaff(): Promise<StaffMember[]> {
    return delay(structuredClone(db.staff));
  },
  getStaff(id: string): Promise<StaffMember | undefined> {
    return delay(structuredClone(db.staff.find((s) => s.id === id)));
  },
  async createStaff(
    input: Omit<StaffMember, 'id' | 'code' | 'schoolId' | 'activated' | 'status' | 'joinedOn'>
  ): Promise<StaffMember> {
    const isSponsor = input.roles.includes('sponsor') || input.roles.includes('treasury');
    const prefix = isSponsor ? db.schools[0].idFormats.sponsorPrefix : db.schools[0].idFormats.staffPrefix;
    const seq = String(db.staff.length + 1).padStart(4, '0');
    let id = `st-${Date.now()}`;
    let code = `${prefix}${seq}`;
    const phone = normalizeCmPhone(input.phone) || input.phone;

    if (isSupabaseConfigured && supabase) {
      const empType =
        input.contractType === 'Part-time'
          ? 'part_time'
          : input.contractType === 'Admin'
          ? 'administration'
          : 'permanent';
      const { data, error } = await supabase.rpc('create_staff_member', {
        p_full_name: input.fullName,
        p_phone: phone,
        p_education_level: input.qualification || '',
        p_employment_type: empType,
        p_role_keys: input.roles,
        p_photo_path: input.photoDataUrl || null,
      });
      if (!error && data && typeof data === 'object' && !Array.isArray(data)) {
        const res = data as { profile_id?: string; display_id?: string };
        if (res.profile_id) id = res.profile_id;
        if (res.display_id) code = res.display_id;
      } else if (error) {
        throw new Error(error.message);
      }
    }

    const member: StaffMember = {
      ...input,
      id,
      schoolId: db.schools[0].id,
      code,
      phone,
      activated: false,
      status: 'Active',
      joinedOn: new Date().toISOString().slice(0, 10),
    };
    db.staff.unshift(member);
    return delay(structuredClone(member), 100);
  },
  updateStaff(id: string, patch: Partial<StaffMember>): Promise<StaffMember | undefined> {
    const idx = db.staff.findIndex((s) => s.id === id);
    if (idx === -1) return delay(undefined);
    db.staff[idx] = { ...db.staff[idx], ...patch };
    return delay(structuredClone(db.staff[idx]), 90);
  },
  async resetStaffPin(staff: StaffMember): Promise<{ code: string; source: 'supabase' | 'server' | 'preview' }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.functions.invoke('reset-pin', {
        body: { targetProfileId: staff.id },
      });
      if (!error && data?.oneTimeCode) {
        return { code: String(data.oneTimeCode), source: 'supabase' };
      }
    }
    const res = await apiFetch('/api/auth/activation-code', {
      method: 'POST',
      body: JSON.stringify({ phone: staff.phone }),
    }).catch(() => null);
    if (res?.ok) {
      const json = (await res.json().catch(() => null)) as { code?: string } | null;
      if (json?.code) return { code: json.code, source: 'server' };
    }
    const preview = String(Math.floor(1000 + Math.random() * 8999));
    return { code: preview, source: 'preview' };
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
  updateStudent(id: string, patch: Partial<Student>): Promise<Student | undefined> {
    const idx = db.students.findIndex((s) => s.id === id);
    if (idx === -1) return delay(undefined);
    db.students[idx] = { ...db.students[idx], ...patch };
    return delay(structuredClone(db.students[idx]), 90);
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
  async lookupParentHint(phone: string): Promise<{ exists: boolean; fullName?: string; childCount?: number }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('lookup_parent_hint', { p_phone: phone });
      if (!error && data && typeof data === 'object' && !Array.isArray(data)) {
        const res = data as { exists?: boolean; full_name?: string; child_count?: number };
        if (res.exists) {
          return { exists: true, fullName: res.full_name, childCount: res.child_count ?? 0 };
        }
        return { exists: false };
      }
    }
    const local = this.findParentByPhone(phone);
    if (!local) return { exists: false };
    return { exists: true, fullName: local.parent.fullName, childCount: local.childCount };
  },
  async registerStudent(input: {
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
    const normalizedPhone = normalizeCmPhone(input.parentPhone) || input.parentPhone;

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('register_student_with_parent', {
        p_full_name: input.fullName,
        p_dob: input.dob,
        p_pob: input.pob,
        p_gender: input.gender,
        p_class_id: input.classId,
        p_registered_on: input.registeredOn,
        p_gov_matricule: input.govMatricule,
        p_previous_school: input.previousSchool,
        p_previous_average: input.previousAverage,
        p_parent_name: input.parentName,
        p_parent_phone: normalizedPhone,
        p_address: input.address,
      });
      if (error) throw new Error(error.message);
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        const res = data as {
          student_id: string;
          display_id: string;
          parent_id: string;
          parent_code: string;
          parent_name: string;
          parent_phone: string;
          is_new_parent: boolean;
        };
        const parent: ParentAccount = {
          id: res.parent_id,
          schoolId: db.schools[0].id,
          code: res.parent_code,
          fullName: res.parent_name,
          phone: res.parent_phone,
          address: input.address.trim(),
          activated: false,
          status: res.is_new_parent ? 'Invitation pending' : 'Active',
        };
        const student: Student = {
          id: res.student_id,
          schoolId: db.schools[0].id,
          matricule: res.display_id,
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
        return { student, parent, isNewParent: res.is_new_parent };
      }
    }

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

    // Create default fee installments for the new student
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
