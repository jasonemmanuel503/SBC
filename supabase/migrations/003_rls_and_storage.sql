-- Migration 003: Granular Multi-Tenant RLS Policies & Storage Buckets (Phase 2)

-- Enable RLS on EVERY tenant table
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subject_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grading_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grade_scale ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teaching_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activation_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.otp_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_parents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mark_sheets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mark_sheet_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.late_arrivals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discipline_remarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_structures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_fee_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_report_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_files ENABLE ROW LEVEL SECURITY;

-- Schools & reference configuration
DROP POLICY IF EXISTS p_schools_read ON public.schools;
CREATE POLICY p_schools_read ON public.schools FOR SELECT
  USING (id = public.current_school_id());

DROP POLICY IF EXISTS p_schools_update ON public.schools;
CREATE POLICY p_schools_update ON public.schools FOR UPDATE
  USING (id = public.current_school_id() AND public.has_permission('settings.manage', 'edit'))
  WITH CHECK (id = public.current_school_id());

-- Helper macro style policies for school-scoped read + settings.manage write
DROP POLICY IF EXISTS p_sections_rw ON public.sections;
CREATE POLICY p_sections_rw ON public.sections FOR SELECT USING (school_id = public.current_school_id());
CREATE POLICY p_sections_mut ON public.sections FOR ALL
  USING (school_id = public.current_school_id() AND public.has_permission('settings.manage', 'edit'))
  WITH CHECK (school_id = public.current_school_id());

DROP POLICY IF EXISTS p_years_r ON public.academic_years;
CREATE POLICY p_years_r ON public.academic_years FOR SELECT USING (school_id = public.current_school_id());
DROP POLICY IF EXISTS p_terms_r ON public.terms;
CREATE POLICY p_terms_r ON public.terms FOR SELECT USING (school_id = public.current_school_id());
DROP POLICY IF EXISTS p_evals_r ON public.evaluations;
CREATE POLICY p_evals_r ON public.evaluations FOR SELECT USING (school_id = public.current_school_id());
DROP POLICY IF EXISTS p_classes_r ON public.classes;
CREATE POLICY p_classes_r ON public.classes FOR SELECT USING (school_id = public.current_school_id());
DROP POLICY IF EXISTS p_subjects_r ON public.subjects;
CREATE POLICY p_subjects_r ON public.subjects FOR SELECT USING (school_id = public.current_school_id());
DROP POLICY IF EXISTS p_class_subjects_r ON public.class_subjects;
CREATE POLICY p_class_subjects_r ON public.class_subjects FOR SELECT USING (school_id = public.current_school_id());
DROP POLICY IF EXISTS p_subject_groups_r ON public.subject_groups;
CREATE POLICY p_subject_groups_r ON public.subject_groups FOR SELECT USING (school_id = public.current_school_id());
DROP POLICY IF EXISTS p_periods_r ON public.periods;
CREATE POLICY p_periods_r ON public.periods FOR SELECT USING (school_id = public.current_school_id());
DROP POLICY IF EXISTS p_grading_rules_r ON public.grading_rules;
CREATE POLICY p_grading_rules_r ON public.grading_rules FOR SELECT USING (school_id = public.current_school_id());
DROP POLICY IF EXISTS p_grade_scale_r ON public.grade_scale;
CREATE POLICY p_grade_scale_r ON public.grade_scale FOR SELECT USING (school_id = public.current_school_id());

-- Profiles & Staff details
DROP POLICY IF EXISTS p_profiles_read ON public.profiles;
CREATE POLICY p_profiles_read ON public.profiles FOR SELECT
  USING (school_id = public.current_school_id() AND (id = auth.uid() OR public.has_permission('staff.manage', 'view') OR public.has_permission('students.register', 'view') OR public.has_permission('sheets.review', 'view')));

DROP POLICY IF EXISTS p_staff_details_read ON public.staff_details;
CREATE POLICY p_staff_details_read ON public.staff_details FOR SELECT
  USING (school_id = public.current_school_id() AND (profile_id = auth.uid() OR public.has_permission('staff.manage', 'view')));

DROP POLICY IF EXISTS p_roles_read ON public.roles;
CREATE POLICY p_roles_read ON public.roles FOR SELECT USING (school_id = public.current_school_id());
DROP POLICY IF EXISTS p_role_perms_read ON public.role_permissions;
CREATE POLICY p_role_perms_read ON public.role_permissions FOR SELECT USING (school_id = public.current_school_id());
DROP POLICY IF EXISTS p_staff_roles_read ON public.staff_roles;
CREATE POLICY p_staff_roles_read ON public.staff_roles FOR SELECT USING (school_id = public.current_school_id());

DROP POLICY IF EXISTS p_teaching_assignments_read ON public.teaching_assignments;
CREATE POLICY p_teaching_assignments_read ON public.teaching_assignments FOR SELECT
  USING (school_id = public.current_school_id() AND (teacher_id = auth.uid() OR public.has_permission('staff.manage', 'view') OR public.has_permission('sheets.review', 'view')));

-- Activation codes & OTP requests: server-side Edge Functions (service_role) only; Principal can view activation_codes metadata
DROP POLICY IF EXISTS p_activation_codes_admin ON public.activation_codes;
CREATE POLICY p_activation_codes_admin ON public.activation_codes FOR SELECT
  USING (school_id = public.current_school_id() AND public.has_permission('staff.manage', 'edit'));

-- Students & Parents (parents strictly see ONLY their linked children)
DROP POLICY IF EXISTS p_students_read ON public.students;
CREATE POLICY p_students_read ON public.students FOR SELECT
  USING (
    school_id = public.current_school_id()
    AND (
      public.is_parent_of(id)
      OR public.has_permission('students.register', 'view')
      OR public.has_permission('marks.view', 'view')
      OR public.has_permission('absences.view', 'view')
      OR public.has_permission('fees.view', 'view')
    )
  );

DROP POLICY IF EXISTS p_students_insert ON public.students;
CREATE POLICY p_students_insert ON public.students FOR INSERT
  WITH CHECK (school_id = public.current_school_id() AND public.has_permission('students.register', 'create'));

DROP POLICY IF EXISTS p_parents_read ON public.parents;
CREATE POLICY p_parents_read ON public.parents FOR SELECT
  USING (school_id = public.current_school_id() AND (profile_id = auth.uid() OR public.has_permission('students.register', 'view') OR public.has_permission('fees.view', 'view')));

DROP POLICY IF EXISTS p_student_parents_read ON public.student_parents;
CREATE POLICY p_student_parents_read ON public.student_parents FOR SELECT
  USING (school_id = public.current_school_id() AND (public.is_parent_of(student_id) OR public.has_permission('students.register', 'view') OR public.has_permission('fees.view', 'view')));

-- Marks & Sheets (teachers strictly scoped to teaching_assignments; Accountant blocked)
DROP POLICY IF EXISTS p_marks_read ON public.marks;
CREATE POLICY p_marks_read ON public.marks FOR SELECT
  USING (
    school_id = public.current_school_id()
    AND (
      public.is_teacher_of(class_id, subject_id)
      OR public.has_permission('sheets.review', 'view')
    )
  );

DROP POLICY IF EXISTS p_marks_write ON public.marks;
CREATE POLICY p_marks_write ON public.marks FOR INSERT
  WITH CHECK (school_id = public.current_school_id() AND public.is_teacher_of(class_id, subject_id) AND public.has_permission('marks.write', 'create'));

DROP POLICY IF EXISTS p_marks_update ON public.marks;
CREATE POLICY p_marks_update ON public.marks FOR UPDATE
  USING (school_id = public.current_school_id() AND public.is_teacher_of(class_id, subject_id) AND public.has_permission('marks.write', 'edit'))
  WITH CHECK (school_id = public.current_school_id() AND public.is_teacher_of(class_id, subject_id));

DROP POLICY IF EXISTS p_sheets_read ON public.mark_sheets;
CREATE POLICY p_sheets_read ON public.mark_sheets FOR SELECT
  USING (school_id = public.current_school_id() AND (teacher_id = auth.uid() OR public.has_permission('sheets.review', 'view')));

DROP POLICY IF EXISTS p_sheet_versions_read ON public.mark_sheet_versions;
CREATE POLICY p_sheet_versions_read ON public.mark_sheet_versions FOR SELECT
  USING (
    school_id = public.current_school_id()
    AND (
      public.has_permission('sheets.review', 'view')
      OR EXISTS (SELECT 1 FROM public.mark_sheets ms WHERE ms.id = sheet_id AND ms.teacher_id = auth.uid())
    )
  );

-- Attendance & Discipline (DM sees absences & discipline, NO finance)
DROP POLICY IF EXISTS p_att_sessions_read ON public.attendance_sessions;
CREATE POLICY p_att_sessions_read ON public.attendance_sessions FOR SELECT
  USING (school_id = public.current_school_id() AND (teacher_id = auth.uid() OR public.has_permission('absences.view', 'view')));

DROP POLICY IF EXISTS p_att_sessions_write ON public.attendance_sessions;
CREATE POLICY p_att_sessions_write ON public.attendance_sessions FOR INSERT
  WITH CHECK (school_id = public.current_school_id() AND public.is_teacher_of(class_id, subject_id) AND public.has_permission('attendance.write', 'create'));

DROP POLICY IF EXISTS p_att_records_read ON public.attendance_records;
CREATE POLICY p_att_records_read ON public.attendance_records FOR SELECT
  USING (
    school_id = public.current_school_id()
    AND (
      public.is_parent_of(student_id)
      OR public.has_permission('absences.view', 'view')
      OR EXISTS (SELECT 1 FROM public.attendance_sessions s WHERE s.id = session_id AND s.teacher_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS p_late_arrivals_rw ON public.late_arrivals;
CREATE POLICY p_late_arrivals_rw ON public.late_arrivals FOR SELECT
  USING (school_id = public.current_school_id() AND (public.is_parent_of(student_id) OR public.has_permission('absences.view', 'view')));

DROP POLICY IF EXISTS p_discipline_read ON public.discipline_remarks;
CREATE POLICY p_discipline_read ON public.discipline_remarks FOR SELECT
  USING (school_id = public.current_school_id() AND (public.is_parent_of(student_id) OR public.has_permission('absences.view', 'view')));

-- Lessons (teachers see own; VP/Principal/DM review)
DROP POLICY IF EXISTS p_lessons_read ON public.lessons;
CREATE POLICY p_lessons_read ON public.lessons FOR SELECT
  USING (school_id = public.current_school_id() AND (teacher_id = auth.uid() OR public.has_permission('sheets.review', 'view') OR public.has_permission('absences.view', 'view')));

DROP POLICY IF EXISTS p_lessons_write ON public.lessons;
CREATE POLICY p_lessons_write ON public.lessons FOR INSERT
  WITH CHECK (school_id = public.current_school_id() AND teacher_id = auth.uid() AND public.is_teacher_of(class_id, subject_id));

DROP POLICY IF EXISTS p_lessons_update ON public.lessons;
CREATE POLICY p_lessons_update ON public.lessons FOR UPDATE
  USING (school_id = public.current_school_id() AND teacher_id = auth.uid())
  WITH CHECK (school_id = public.current_school_id() AND teacher_id = auth.uid());

-- Payroll & Rates (Principal, Accountant, Treasury, Sponsor read; teachers see ONLY their own payroll_line)
DROP POLICY IF EXISTS p_rate_cards_read ON public.rate_cards;
CREATE POLICY p_rate_cards_read ON public.rate_cards FOR SELECT
  USING (school_id = public.current_school_id() AND public.has_permission('rates.view', 'view'));

DROP POLICY IF EXISTS p_teacher_rates_read ON public.teacher_rates;
CREATE POLICY p_teacher_rates_read ON public.teacher_rates FOR SELECT
  USING (school_id = public.current_school_id() AND (public.has_permission('rates.view', 'view') OR teacher_id = auth.uid()));

DROP POLICY IF EXISTS p_payroll_runs_read ON public.payroll_runs;
CREATE POLICY p_payroll_runs_read ON public.payroll_runs FOR SELECT
  USING (school_id = public.current_school_id() AND (public.has_permission('rates.view', 'view') OR public.has_permission('payroll.approve', 'view')));

DROP POLICY IF EXISTS p_payroll_lines_read ON public.payroll_lines;
CREATE POLICY p_payroll_lines_read ON public.payroll_lines FOR SELECT
  USING (school_id = public.current_school_id() AND (teacher_id = auth.uid() OR public.has_permission('rates.view', 'view') OR public.has_permission('payroll.approve', 'view')));

-- Fees & Payments (Parents see ONLY their own linked children's payments; DM has NO finance permission)
DROP POLICY IF EXISTS p_fee_structures_read ON public.fee_structures;
CREATE POLICY p_fee_structures_read ON public.fee_structures FOR SELECT
  USING (school_id = public.current_school_id());

DROP POLICY IF EXISTS p_fee_accounts_read ON public.student_fee_accounts;
CREATE POLICY p_fee_accounts_read ON public.student_fee_accounts FOR SELECT
  USING (school_id = public.current_school_id() AND (public.is_parent_of(student_id) OR public.has_permission('fees.view', 'view')));

DROP POLICY IF EXISTS p_payments_read ON public.payments;
CREATE POLICY p_payments_read ON public.payments FOR SELECT
  USING (school_id = public.current_school_id() AND (public.is_parent_of(student_id) OR public.has_permission('fees.view', 'view')));

-- Report Cards (Parents see ONLY published cards for their linked children)
DROP POLICY IF EXISTS p_report_settings_r ON public.school_report_settings;
CREATE POLICY p_report_settings_r ON public.school_report_settings FOR SELECT
  USING (school_id = public.current_school_id());

DROP POLICY IF EXISTS p_report_cards_read ON public.report_cards;
CREATE POLICY p_report_cards_read ON public.report_cards FOR SELECT
  USING (
    school_id = public.current_school_id()
    AND (
      (public.is_parent_of(student_id) AND published_at IS NOT NULL)
      OR public.has_permission('sheets.review', 'view')
      OR public.has_permission('absences.view', 'view')
    )
  );

-- Audit log & Notifications
DROP POLICY IF EXISTS p_audit_read ON public.audit_log;
CREATE POLICY p_audit_read ON public.audit_log FOR SELECT
  USING (school_id = public.current_school_id() AND public.has_permission('settings.manage', 'view'));

DROP POLICY IF EXISTS p_notifications_read ON public.notifications;
CREATE POLICY p_notifications_read ON public.notifications FOR SELECT
  USING (school_id = public.current_school_id() AND profile_id = auth.uid());

-- Storage Buckets & Policies
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('logos', 'logos', true),
  ('staff-photos', 'staff-photos', false),
  ('staff-documents', 'staff-documents', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS storage_logos_public_read ON storage.objects;
CREATE POLICY storage_logos_public_read ON storage.objects FOR SELECT
  USING (bucket_id = 'logos');

DROP POLICY IF EXISTS storage_logos_admin_write ON storage.objects;
CREATE POLICY storage_logos_admin_write ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'logos'
    AND (storage.foldername(name))[1] = public.current_school_id()::text
    AND public.has_permission('settings.manage', 'edit')
  );

DROP POLICY IF EXISTS storage_private_staff_read ON storage.objects;
CREATE POLICY storage_private_staff_read ON storage.objects FOR SELECT
  USING (
    bucket_id IN ('staff-photos', 'staff-documents')
    AND (storage.foldername(name))[1] = public.current_school_id()::text
    AND (
      public.has_permission('staff.manage', 'view')
      OR (storage.foldername(name))[2] = auth.uid()::text
    )
  );
