-- Migration 004: Phase 3 Administration RPCs, Audit Triggers & Write Policies
-- Covers 3.1 Settings audit, 3.2 Staff/Roles, 3.3 Classes/Subjects/Timetable CRUD,
-- 3.4 Single-transaction Student+Parent registration & parent hint RPC,
-- 3.5 Append-only Teacher Rate history, 3.6 Platform Owner school provisioning.

-- =============================================================================
-- 1. GENERIC AUDIT TRIGGER (Settings, Roles, Rates, Classes, Subjects)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.write_audit_entry()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_school_id uuid;
  v_row_id text;
  v_before jsonb;
  v_after jsonb;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_before := to_jsonb(OLD);
    v_after := NULL;
    v_row_id := COALESCE(OLD.id::text, '');
    v_school_id := CASE WHEN TG_TABLE_NAME = 'schools' THEN OLD.id ELSE (v_before ->> 'school_id')::uuid END;
  ELSIF TG_OP = 'UPDATE' THEN
    v_before := to_jsonb(OLD);
    v_after := to_jsonb(NEW);
    v_row_id := COALESCE(NEW.id::text, '');
    v_school_id := CASE WHEN TG_TABLE_NAME = 'schools' THEN NEW.id ELSE (v_after ->> 'school_id')::uuid END;
  ELSE
    v_before := NULL;
    v_after := to_jsonb(NEW);
    v_row_id := COALESCE(NEW.id::text, '');
    v_school_id := CASE WHEN TG_TABLE_NAME = 'schools' THEN NEW.id ELSE (v_after ->> 'school_id')::uuid END;
  END IF;

  INSERT INTO public.audit_log (school_id, actor_id, action, table_name, row_id, before, after)
  VALUES (v_school_id, auth.uid(), lower(TG_OP), TG_TABLE_NAME, v_row_id, v_before, v_after);

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_schools ON public.schools;
CREATE TRIGGER trg_audit_schools
  AFTER UPDATE ON public.schools
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_entry();

DROP TRIGGER IF EXISTS trg_audit_grading_rules ON public.grading_rules;
CREATE TRIGGER trg_audit_grading_rules
  AFTER INSERT OR UPDATE ON public.grading_rules
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_entry();

DROP TRIGGER IF EXISTS trg_audit_roles ON public.roles;
CREATE TRIGGER trg_audit_roles
  AFTER INSERT OR UPDATE OR DELETE ON public.roles
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_entry();

DROP TRIGGER IF EXISTS trg_audit_role_permissions ON public.role_permissions;
CREATE TRIGGER trg_audit_role_permissions
  AFTER INSERT OR UPDATE OR DELETE ON public.role_permissions
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_entry();

DROP TRIGGER IF EXISTS trg_audit_rate_cards ON public.rate_cards;
CREATE TRIGGER trg_audit_rate_cards
  AFTER INSERT OR UPDATE ON public.rate_cards
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_entry();

-- Append-only history guard on teacher_rates (past payroll rate assignments never change)
CREATE OR REPLACE FUNCTION public.prevent_teacher_rate_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'teacher_rates is append-only; insert a new rate row with an effective_from date instead';
END;
$$;

DROP TRIGGER IF EXISTS trg_teacher_rates_immutable ON public.teacher_rates;
CREATE TRIGGER trg_teacher_rates_immutable
  BEFORE UPDATE OR DELETE ON public.teacher_rates
  FOR EACH ROW EXECUTE FUNCTION public.prevent_teacher_rate_mutation();

-- =============================================================================
-- 2. WRITE RLS POLICIES FOR PHASE 3 ADMIN MODULES
-- =============================================================================

DROP POLICY IF EXISTS p_classes_write ON public.classes;
CREATE POLICY p_classes_write ON public.classes FOR ALL
  USING (school_id = public.current_school_id() AND public.has_permission('settings.manage', 'edit'))
  WITH CHECK (school_id = public.current_school_id());

DROP POLICY IF EXISTS p_subjects_write ON public.subjects;
CREATE POLICY p_subjects_write ON public.subjects FOR ALL
  USING (school_id = public.current_school_id() AND public.has_permission('settings.manage', 'edit'))
  WITH CHECK (school_id = public.current_school_id());

DROP POLICY IF EXISTS p_periods_write ON public.periods;
CREATE POLICY p_periods_write ON public.periods FOR ALL
  USING (school_id = public.current_school_id() AND public.has_permission('settings.manage', 'edit'))
  WITH CHECK (school_id = public.current_school_id());

DROP POLICY IF EXISTS p_teaching_assignments_write ON public.teaching_assignments;
CREATE POLICY p_teaching_assignments_write ON public.teaching_assignments FOR ALL
  USING (school_id = public.current_school_id() AND public.has_permission('staff.manage', 'edit'))
  WITH CHECK (school_id = public.current_school_id());

DROP POLICY IF EXISTS p_roles_write ON public.roles;
CREATE POLICY p_roles_write ON public.roles FOR ALL
  USING (school_id = public.current_school_id() AND public.has_permission('settings.manage', 'edit'))
  WITH CHECK (school_id = public.current_school_id());

DROP POLICY IF EXISTS p_role_perms_write ON public.role_permissions;
CREATE POLICY p_role_perms_write ON public.role_permissions FOR ALL
  USING (school_id = public.current_school_id() AND public.has_permission('settings.manage', 'edit'))
  WITH CHECK (school_id = public.current_school_id());

DROP POLICY IF EXISTS p_rate_cards_write ON public.rate_cards;
CREATE POLICY p_rate_cards_write ON public.rate_cards FOR ALL
  USING (school_id = public.current_school_id() AND public.has_permission('rates.view', 'edit'))
  WITH CHECK (school_id = public.current_school_id());

DROP POLICY IF EXISTS p_teacher_rates_insert ON public.teacher_rates;
CREATE POLICY p_teacher_rates_insert ON public.teacher_rates FOR INSERT
  WITH CHECK (school_id = public.current_school_id() AND public.has_permission('rates.view', 'edit'));

DROP POLICY IF EXISTS p_students_update ON public.students;
CREATE POLICY p_students_update ON public.students FOR UPDATE
  USING (school_id = public.current_school_id() AND public.has_permission('students.register', 'edit'))
  WITH CHECK (school_id = public.current_school_id());

DROP POLICY IF EXISTS p_profiles_admin_update ON public.profiles;
CREATE POLICY p_profiles_admin_update ON public.profiles FOR UPDATE
  USING (school_id = public.current_school_id() AND public.has_permission('staff.manage', 'edit'))
  WITH CHECK (school_id = public.current_school_id());

-- =============================================================================
-- 3. RPC: lookup_parent_hint (ONLY returns exists, full_name, child_count)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.lookup_parent_hint(p_phone text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
DECLARE
  v_school_id uuid := public.current_school_id();
  v_digits text := regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g');
  v_phone_e164 text;
  v_parent_id uuid;
  v_full_name text;
  v_child_count integer;
BEGIN
  IF v_school_id IS NULL OR NOT public.has_permission('students.register', 'view') THEN
    RAISE EXCEPTION 'Insufficient permission to look up parent records';
  END IF;

  IF length(v_digits) = 9 THEN
    v_phone_e164 := '+237' || v_digits;
  ELSIF v_digits LIKE '237%' AND length(v_digits) >= 12 THEN
    v_phone_e164 := '+' || left(v_digits, 12);
  ELSE
    RETURN jsonb_build_object('exists', false);
  END IF;

  SELECT p.id, pr.full_name
  INTO v_parent_id, v_full_name
  FROM public.parents p
  JOIN public.profiles pr ON pr.id = p.profile_id
  WHERE p.school_id = v_school_id
    AND pr.phone_e164 = v_phone_e164
  LIMIT 1;

  IF v_parent_id IS NULL THEN
    RETURN jsonb_build_object('exists', false);
  END IF;

  SELECT count(*)::integer INTO v_child_count
  FROM public.student_parents sp
  WHERE sp.parent_id = v_parent_id AND sp.school_id = v_school_id;

  RETURN jsonb_build_object(
    'exists', true,
    'full_name', v_full_name,
    'child_count', v_child_count
  );
END;
$$;

-- =============================================================================
-- 4. RPC: register_student_with_parent (Single atomic transaction)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.register_student_with_parent(
  p_full_name text,
  p_dob date,
  p_pob text,
  p_gender char(1),
  p_class_id uuid,
  p_registered_on date,
  p_gov_matricule text,
  p_previous_school text,
  p_previous_average numeric,
  p_parent_name text,
  p_parent_phone text,
  p_address text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_school_id uuid := public.current_school_id();
  v_digits text := regexp_replace(COALESCE(p_parent_phone, ''), '\D', '', 'g');
  v_phone_e164 text;
  v_section_id uuid;
  v_cycle text;
  v_parent_profile_id uuid;
  v_parent_id uuid;
  v_parent_code text;
  v_parent_full_name text;
  v_is_new_parent boolean := false;
  v_student_id uuid;
  v_student_code text;
  v_structure_id uuid;
  v_year_suffix text := to_char(COALESCE(p_registered_on, current_date), 'YY');
BEGIN
  IF v_school_id IS NULL OR NOT public.has_permission('students.register', 'create') THEN
    RAISE EXCEPTION 'Insufficient permission to register students';
  END IF;

  IF length(v_digits) = 9 THEN
    v_phone_e164 := '+237' || v_digits;
  ELSIF v_digits LIKE '237%' AND length(v_digits) >= 12 THEN
    v_phone_e164 := '+' || left(v_digits, 12);
  ELSE
    RAISE EXCEPTION 'Valid Cameroon phone number (+237) is required';
  END IF;

  SELECT section_id, cycle INTO v_section_id, v_cycle
  FROM public.classes
  WHERE id = p_class_id AND school_id = v_school_id;

  IF v_section_id IS NULL THEN
    RAISE EXCEPTION 'Class not found in this school';
  END IF;

  -- Match existing parent by normalized phone_e164
  SELECT p.id, pr.id, pr.display_id, pr.full_name
  INTO v_parent_id, v_parent_profile_id, v_parent_code, v_parent_full_name
  FROM public.parents p
  JOIN public.profiles pr ON pr.id = p.profile_id
  WHERE p.school_id = v_school_id AND pr.phone_e164 = v_phone_e164
  LIMIT 1;

  IF v_parent_id IS NULL THEN
    v_is_new_parent := true;
    v_parent_profile_id := gen_random_uuid();
    v_parent_code := public.next_display_id(v_school_id, 'parent', '');
    v_parent_full_name := trim(p_parent_name);

    INSERT INTO public.profiles (id, school_id, kind, full_name, phone_e164, display_id, status)
    VALUES (v_parent_profile_id, v_school_id, 'parent', v_parent_full_name, v_phone_e164, v_parent_code, 'invited');

    INSERT INTO public.parents (school_id, profile_id, address_locality)
    VALUES (v_school_id, v_parent_profile_id, COALESCE(trim(p_address), ''))
    RETURNING id INTO v_parent_id;
  END IF;

  -- Create student with sequential ABBR-YY-0001 matricule
  v_student_code := public.next_display_id(v_school_id, 'student', v_year_suffix);
  INSERT INTO public.students (
    school_id, section_id, class_id, display_id, gov_matricule,
    full_name, date_of_birth, place_of_birth, gender,
    previous_school, previous_average, registered_on, registered_by, status
  )
  VALUES (
    v_school_id, v_section_id, p_class_id, v_student_code, NULLIF(trim(p_gov_matricule), ''),
    trim(p_full_name), p_dob, COALESCE(trim(p_pob), ''), p_gender,
    NULLIF(trim(p_previous_school), ''), p_previous_average, COALESCE(p_registered_on, current_date),
    auth.uid(), 'active'
  )
  RETURNING id INTO v_student_id;

  INSERT INTO public.student_parents (school_id, student_id, parent_id, relation, is_primary)
  VALUES (v_school_id, v_student_id, v_parent_id, 'guardian', true);

  -- Attach fee account from matching section/cycle/current academic year
  SELECT fs.id INTO v_structure_id
  FROM public.fee_structures fs
  JOIN public.academic_years ay ON ay.id = fs.academic_year_id
  WHERE fs.school_id = v_school_id
    AND fs.section_id = v_section_id
    AND fs.cycle = v_cycle
    AND ay.is_current = true
  LIMIT 1;

  IF v_structure_id IS NOT NULL THEN
    INSERT INTO public.student_fee_accounts (school_id, student_id, structure_id, adjustments)
    VALUES (v_school_id, v_student_id, v_structure_id, 0)
    ON CONFLICT (student_id) DO NOTHING;
  END IF;

  INSERT INTO public.audit_log (school_id, actor_id, action, table_name, row_id, after)
  VALUES (
    v_school_id,
    auth.uid(),
    'student.register',
    'students',
    v_student_id::text,
    jsonb_build_object('display_id', v_student_code, 'parent_code', v_parent_code, 'is_new_parent', v_is_new_parent)
  );

  RETURN jsonb_build_object(
    'student_id', v_student_id,
    'display_id', v_student_code,
    'parent_id', v_parent_id,
    'parent_code', v_parent_code,
    'parent_name', v_parent_full_name,
    'parent_phone', v_phone_e164,
    'is_new_parent', v_is_new_parent
  );
END;
$$;

-- =============================================================================
-- 5. RPC: create_staff_member (Sequential ABBR-ST-0001 / ABBR-SP-0001)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.create_staff_member(
  p_full_name text,
  p_phone text,
  p_education_level text,
  p_employment_type public.employment_type,
  p_role_keys text[],
  p_photo_path text DEFAULT NULL,
  p_id_number text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_school_id uuid := public.current_school_id();
  v_digits text := regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g');
  v_phone_e164 text;
  v_is_sponsor boolean := ('sponsor' = ANY(p_role_keys) OR 'treasury' = ANY(p_role_keys));
  v_profile_id uuid := gen_random_uuid();
  v_code text;
  v_role_key text;
  v_role_id uuid;
BEGIN
  IF v_school_id IS NULL OR NOT public.has_permission('staff.manage', 'create') THEN
    RAISE EXCEPTION 'Insufficient permission to create staff accounts';
  END IF;

  IF length(v_digits) = 9 THEN
    v_phone_e164 := '+237' || v_digits;
  ELSIF v_digits LIKE '237%' AND length(v_digits) >= 12 THEN
    v_phone_e164 := '+' || left(v_digits, 12);
  ELSE
    RAISE EXCEPTION 'Valid Cameroon phone number (+237) is required';
  END IF;

  v_code := public.next_display_id(v_school_id, CASE WHEN v_is_sponsor THEN 'sponsor' ELSE 'staff' END, '');

  INSERT INTO public.profiles (id, school_id, kind, full_name, phone_e164, photo_path, display_id, status)
  VALUES (
    v_profile_id, v_school_id,
    CASE WHEN v_is_sponsor THEN 'sponsor'::public.profile_kind ELSE 'staff'::public.profile_kind END,
    trim(p_full_name), v_phone_e164, p_photo_path, v_code, 'invited'
  );

  INSERT INTO public.staff_details (school_id, profile_id, id_number, education_level, employment_type, start_date)
  VALUES (v_school_id, v_profile_id, NULLIF(trim(p_id_number), ''), p_education_level, p_employment_type, current_date);

  FOREACH v_role_key IN ARRAY p_role_keys LOOP
    SELECT id INTO v_role_id FROM public.roles WHERE school_id = v_school_id AND key = v_role_key LIMIT 1;
    IF v_role_id IS NOT NULL THEN
      INSERT INTO public.staff_roles (school_id, profile_id, role_id)
      VALUES (v_school_id, v_profile_id, v_role_id)
      ON CONFLICT DO NOTHING;
    END IF;
  END LOOP;

  INSERT INTO public.audit_log (school_id, actor_id, action, table_name, row_id, after)
  VALUES (v_school_id, auth.uid(), 'staff.create', 'profiles', v_profile_id::text, jsonb_build_object('display_id', v_code, 'roles', p_role_keys));

  RETURN jsonb_build_object('profile_id', v_profile_id, 'display_id', v_code, 'phone_e164', v_phone_e164);
END;
$$;

-- =============================================================================
-- 6. RPC: create_tenant_school (Platform Owner only)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.create_tenant_school(
  p_name text,
  p_abbr text,
  p_town text,
  p_region text,
  p_principal_name text,
  p_principal_phone text,
  p_sections text[] DEFAULT ARRAY['secondary']::text[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_roles jsonb := COALESCE(auth.jwt() -> 'app_metadata' -> 'roles', '[]'::jsonb);
  v_abbr text := upper(trim(p_abbr));
  v_school_id uuid := gen_random_uuid();
  v_principal_id uuid := gen_random_uuid();
  v_principal_role_id uuid;
  v_setup_code text;
  v_principal_code text;
  v_digits text := regexp_replace(COALESCE(p_principal_phone, ''), '\D', '', 'g');
  v_phone_e164 text;
BEGIN
  IF NOT (v_roles ? 'platform') THEN
    RAISE EXCEPTION 'Platform Owner role required to create tenant schools';
  END IF;

  IF v_abbr !~ '^[A-Z]{2,6}$' THEN
    RAISE EXCEPTION 'Abbreviation must be 2 to 6 uppercase letters';
  END IF;

  IF EXISTS (SELECT 1 FROM public.schools WHERE abbreviation = v_abbr) THEN
    RAISE EXCEPTION 'School abbreviation % is already taken', v_abbr;
  END IF;

  v_phone_e164 := CASE WHEN length(v_digits) = 9 THEN '+237' || v_digits ELSE '+' || v_digits END;
  v_setup_code := v_abbr || '-' || lpad((floor(random() * 9000) + 1000)::int::text, 4, '0');

  INSERT INTO public.schools (id, name, short_name, abbreviation, town, region, status)
  VALUES (v_school_id, trim(p_name), split_part(trim(p_name), ' ', 1), v_abbr, trim(p_town), trim(p_region), 'setup');

  INSERT INTO public.sections (school_id, type, name)
  VALUES
    (v_school_id, 'secondary', 'Secondary Section'),
    (v_school_id, 'primary', 'Primary Section'),
    (v_school_id, 'nursery', 'Nursery Section');

  INSERT INTO public.grading_rules (school_id) VALUES (v_school_id);

  INSERT INTO public.roles (school_id, key, name, is_system)
  VALUES (v_school_id, 'principal', 'Principal', true)
  RETURNING id INTO v_principal_role_id;

  v_principal_code := public.next_display_id(v_school_id, 'staff', '');
  INSERT INTO public.profiles (id, school_id, kind, full_name, phone_e164, display_id, status)
  VALUES (v_principal_id, v_school_id, 'staff', trim(p_principal_name), v_phone_e164, v_principal_code, 'invited');

  INSERT INTO public.staff_roles (school_id, profile_id, role_id)
  VALUES (v_school_id, v_principal_id, v_principal_role_id);

  INSERT INTO public.audit_log (school_id, actor_id, action, table_name, row_id, after)
  VALUES (v_school_id, auth.uid(), 'platform.create_school', 'schools', v_school_id::text, jsonb_build_object('abbr', v_abbr));

  RETURN jsonb_build_object(
    'school_id', v_school_id,
    'abbreviation', v_abbr,
    'principal_id', v_principal_id,
    'principal_code', v_principal_code,
    'setup_code', v_setup_code
  );
END;
$$;
