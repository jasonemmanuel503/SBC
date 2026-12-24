-- Migration 002: Database Functions, Triggers, and Views (Phase 2)

-- 1. Generic updated_at timestamp trigger
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- 2. Immutable school abbreviation trigger
CREATE OR REPLACE FUNCTION public.prevent_school_abbr_change()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.abbreviation IS DISTINCT FROM OLD.abbreviation THEN
    RAISE EXCEPTION 'School abbreviation cannot be changed after creation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_schools_immutable_abbr ON public.schools;
CREATE TRIGGER trg_schools_immutable_abbr
  BEFORE UPDATE ON public.schools
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_school_abbr_change();

-- 3. Lesson lock triggers (enforced in DB, not only UI)
--    Forbids changing teacher_id, class_id, subject_id, lesson_date, periods_taught, title after INSERT.
--    Only objectives and covered notes may change (and sets edited_at = now()).
CREATE OR REPLACE FUNCTION public.enforce_lesson_lock()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.teacher_id IS DISTINCT FROM OLD.teacher_id
     OR NEW.class_id IS DISTINCT FROM OLD.class_id
     OR NEW.subject_id IS DISTINCT FROM OLD.subject_id
     OR NEW.lesson_date IS DISTINCT FROM OLD.lesson_date
     OR NEW.periods_taught IS DISTINCT FROM OLD.periods_taught
     OR NEW.title IS DISTINCT FROM OLD.title THEN
    RAISE EXCEPTION 'Locked lesson fields (teacher, class, subject, date, periods, title) cannot be modified after saving';
  END IF;

  IF NEW.objectives IS DISTINCT FROM OLD.objectives
     OR NEW.covered IS DISTINCT FROM OLD.covered THEN
    NEW.edited_at := now();
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lessons_lock_update ON public.lessons;
CREATE TRIGGER trg_lessons_lock_update
  BEFORE UPDATE ON public.lessons
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_lesson_lock();

--    Blocks deleting lessons that have already been sent to administration
CREATE OR REPLACE FUNCTION public.prevent_delete_sent_lesson()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status = 'sent' THEN
    RAISE EXCEPTION 'Sent lessons cannot be deleted';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_lessons_no_delete_sent ON public.lessons;
CREATE TRIGGER trg_lessons_no_delete_sent
  BEFORE DELETE ON public.lessons
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_delete_sent_lesson();

-- 4. Append-only payments ledger guard (block DELETE)
CREATE OR REPLACE FUNCTION public.prevent_payment_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Payments ledger is append-only; rows cannot be deleted';
END;
$$;

DROP TRIGGER IF EXISTS trg_payments_no_delete ON public.payments;
CREATE TRIGGER trg_payments_no_delete
  BEFORE DELETE ON public.payments
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_payment_delete();

-- 5. Gap-tolerant sequential display_id generator (per school and entity type)
CREATE OR REPLACE FUNCTION public.next_display_id(
  p_school_id uuid,
  p_entity_type text,
  p_year_suffix text DEFAULT ''
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_abbr text;
  v_next integer;
  v_prefix text;
BEGIN
  SELECT abbreviation INTO v_abbr FROM public.schools WHERE id = p_school_id;
  IF v_abbr IS NULL THEN
    RAISE EXCEPTION 'School not found';
  END IF;

  INSERT INTO public.display_id_counters (school_id, entity_type, year_suffix, last_value)
  VALUES (p_school_id, p_entity_type, p_year_suffix, 1)
  ON CONFLICT (school_id, entity_type, year_suffix)
  DO UPDATE SET last_value = public.display_id_counters.last_value + 1
  RETURNING last_value INTO v_next;

  CASE p_entity_type
    WHEN 'staff' THEN v_prefix := v_abbr || '-ST-';
    WHEN 'parent' THEN v_prefix := v_abbr || '-PA-';
    WHEN 'sponsor' THEN v_prefix := v_abbr || '-SP-';
    WHEN 'student' THEN v_prefix := v_abbr || '-' || COALESCE(NULLIF(p_year_suffix, ''), to_char(now(), 'YY')) || '-';
    WHEN 'report_t1' THEN v_prefix := v_abbr || '-RC-T1-' || COALESCE(NULLIF(p_year_suffix, ''), to_char(now(), 'YY')) || '-';
    WHEN 'report_t2' THEN v_prefix := v_abbr || '-RC-T2-' || COALESCE(NULLIF(p_year_suffix, ''), to_char(now(), 'YY')) || '-';
    WHEN 'report_t3' THEN v_prefix := v_abbr || '-RC-T3-' || COALESCE(NULLIF(p_year_suffix, ''), to_char(now(), 'YY')) || '-';
    WHEN 'receipt' THEN v_prefix := v_abbr || '-REC-';
    ELSE RAISE EXCEPTION 'Unknown display_id entity_type: %', p_entity_type;
  END CASE;

  RETURN v_prefix || lpad(v_next::text, 4, '0');
END;
$$;

-- 6. Auth & permission helper functions (used by RLS & views)
CREATE OR REPLACE FUNCTION public.current_school_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT COALESCE(
    NULLIF(auth.jwt() ->> 'school_id', '')::uuid,
    (SELECT school_id FROM public.profiles WHERE id = auth.uid() LIMIT 1)
  );
$$;

CREATE OR REPLACE FUNCTION public.has_permission(p_key text, p_action text DEFAULT 'view')
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_roles sr
    JOIN public.role_permissions rp ON rp.role_id = sr.role_id
    WHERE sr.profile_id = auth.uid()
      AND rp.permission_key = p_key
      AND (
        (p_action = 'view' AND rp.can_view)
        OR (p_action = 'create' AND rp.can_create)
        OR (p_action = 'edit' AND rp.can_edit)
        OR (p_action = 'approve' AND rp.can_approve)
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.is_teacher_of(p_class_id uuid, p_subject_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.teaching_assignments ta
    WHERE ta.teacher_id = auth.uid()
      AND ta.class_id = p_class_id
      AND ta.subject_id = p_subject_id
  );
$$;

CREATE OR REPLACE FUNCTION public.is_parent_of(p_student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.student_parents sp
    JOIN public.parents p ON p.id = sp.parent_id
    WHERE p.profile_id = auth.uid()
      AND sp.student_id = p_student_id
  );
$$;

-- 7. View: absences_monthly (per student per month, periods, hours = periods * 0.75, minutes = periods * 45)
CREATE OR REPLACE VIEW public.absences_monthly
WITH (security_invoker = true) AS
SELECT
  ar.school_id,
  ar.student_id,
  s.full_name AS student_name,
  s.class_id,
  date_trunc('month', ses.session_date)::date AS month_start,
  count(*) AS absent_periods,
  count(*) * 45 AS absent_minutes,
  round(count(*) * 0.75, 2) AS absent_hours,
  count(*) FILTER (WHERE ar.justified) AS justified_periods,
  round(count(*) FILTER (WHERE ar.justified) * 0.75, 2) AS justified_hours,
  count(*) FILTER (WHERE NOT ar.justified) AS unjustified_periods,
  round(count(*) FILTER (WHERE NOT ar.justified) * 0.75, 2) AS unjustified_hours,
  jsonb_agg(
    jsonb_build_object(
      'date', ses.session_date,
      'period', p.label,
      'starts_at', p.starts_at,
      'ends_at', p.ends_at,
      'subject_id', ses.subject_id,
      'teacher_id', ses.teacher_id,
      'justified', ar.justified,
      'reason', ar.reason,
      'marked_at', ar.marked_at
    ) ORDER BY ses.session_date DESC, p.starts_at ASC
  ) AS details
FROM public.attendance_records ar
JOIN public.attendance_sessions ses ON ses.id = ar.session_id
JOIN public.periods p ON p.id = ses.period_id
JOIN public.students s ON s.id = ar.student_id
WHERE ar.status = 'absent'
GROUP BY ar.school_id, ar.student_id, s.full_name, s.class_id, date_trunc('month', ses.session_date)::date;

-- 8. View: student_fee_balances (append-only balance calculation)
CREATE OR REPLACE VIEW public.student_fee_balances
WITH (security_invoker = true) AS
SELECT
  sfa.school_id,
  sfa.student_id,
  fs.total + sfa.adjustments AS total_due,
  COALESCE(sum(p.amount) FILTER (WHERE p.status = 'succeeded'), 0) AS total_paid,
  GREATEST(0, (fs.total + sfa.adjustments) - COALESCE(sum(p.amount) FILTER (WHERE p.status = 'succeeded'), 0)) AS balance
FROM public.student_fee_accounts sfa
JOIN public.fee_structures fs ON fs.id = sfa.structure_id
LEFT JOIN public.payments p ON p.student_id = sfa.student_id AND p.school_id = sfa.school_id
GROUP BY sfa.school_id, sfa.student_id, fs.total, sfa.adjustments;

-- 9. Function: review_marks_with_averages (AVERAGE exposed ONLY to roles with sheets.review permission)
CREATE OR REPLACE FUNCTION public.get_sheet_averages(
  p_class_id uuid,
  p_subject_id uuid,
  p_evaluation_id uuid
)
RETURNS TABLE (
  student_id uuid,
  ca numeric,
  exam numeric,
  exam_absent boolean,
  average numeric,
  passed boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
BEGIN
  IF NOT public.has_permission('sheets.review', 'view') THEN
    RAISE EXCEPTION 'Insufficient permission: sheets.review required to view computed averages';
  END IF;

  RETURN QUERY
  SELECT
    m.student_id,
    m.ca,
    m.exam,
    m.exam_absent,
    CASE
      WHEN m.exam_absent OR m.ca IS NULL OR m.exam IS NULL THEN NULL
      ELSE round(m.ca * COALESCE(gr.ca_weight, 0.20) + m.exam * COALESCE(gr.exam_weight, 0.80), 2)
    END AS average,
    CASE
      WHEN m.exam_absent OR m.ca IS NULL OR m.exam IS NULL THEN NULL
      WHEN gr.exam_minimum IS NOT NULL AND m.exam < gr.exam_minimum THEN false
      ELSE (m.ca * COALESCE(gr.ca_weight, 0.20) + m.exam * COALESCE(gr.exam_weight, 0.80)) >= COALESCE(gr.pass_mark, 10.00)
    END AS passed
  FROM public.marks m
  LEFT JOIN public.grading_rules gr ON gr.school_id = m.school_id
  WHERE m.school_id = public.current_school_id()
    AND m.class_id = p_class_id
    AND m.subject_id = p_subject_id
    AND m.evaluation_id = p_evaluation_id;
END;
$$;
