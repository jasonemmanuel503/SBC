-- =============================================================================
-- Phase 5: Reports, Dashboards, Lesson Verification & Locked Monthly Payroll
-- =============================================================================

-- 1. Trigger: Prevent edits/deletes on payroll_lines once run is approved or paid
CREATE OR REPLACE FUNCTION public.prevent_locked_payroll_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_status text;
BEGIN
  SELECT status INTO v_status
  FROM public.payroll_runs
  WHERE id = coalesce(NEW.run_id, OLD.run_id);

  IF v_status IN ('approved', 'paid') THEN
    RAISE EXCEPTION 'Payroll run is % and locked against further edits', v_status;
  END IF;

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

DROP TRIGGER IF EXISTS trg_payroll_lines_lock_approved ON public.payroll_lines;
CREATE TRIGGER trg_payroll_lines_lock_approved
  BEFORE UPDATE OR DELETE ON public.payroll_lines
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_locked_payroll_mutation();

-- 2. RPC: Forward frozen mark sheet snapshot from VP to Principal unchanged
CREATE OR REPLACE FUNCTION public.forward_mark_sheet_to_principal(p_sheet_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_school_id uuid := public.current_school_id();
  v_actor_id uuid := auth.uid();
  v_sheet public.mark_sheets%ROWTYPE;
  v_latest_version public.mark_sheet_versions%ROWTYPE;
  v_pr_id uuid;
BEGIN
  IF v_actor_id IS NULL OR v_school_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.has_permission('marks', 'approve') THEN
    RAISE EXCEPTION 'Only Vice Principal or Principal can forward mark sheets';
  END IF;

  SELECT * INTO v_sheet
  FROM public.mark_sheets
  WHERE id = p_sheet_id AND school_id = v_school_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Mark sheet not found';
  END IF;

  SELECT * INTO v_latest_version
  FROM public.mark_sheet_versions
  WHERE sheet_id = p_sheet_id
  ORDER BY version DESC
  LIMIT 1;

  UPDATE public.mark_sheets
  SET status = 'forwarded', updated_at = now()
  WHERE id = p_sheet_id;

  IF v_latest_version.id IS NOT NULL THEN
    UPDATE public.mark_sheet_versions
    SET forwarded_at = now()
    WHERE id = v_latest_version.id;
  END IF;

  FOR v_pr_id IN
    SELECT DISTINCT sr.profile_id
    FROM public.staff_roles sr
    JOIN public.roles r ON r.id = sr.role_id
    JOIN public.profiles p ON p.id = sr.profile_id
    WHERE p.school_id = v_school_id AND r.key = 'principal'
  LOOP
    INSERT INTO public.notifications (school_id, profile_id, kind, payload)
    VALUES (
      v_school_id,
      v_pr_id,
      'mark_sheet_forwarded',
      jsonb_build_object(
        'sheet_id', v_sheet.id,
        'version', coalesce(v_latest_version.version, 1),
        'class_id', v_sheet.class_id,
        'subject_id', v_sheet.subject_id,
        'evaluation_id', v_sheet.evaluation_id
      )
    );
  END LOOP;

  INSERT INTO public.audit_log (school_id, actor_id, action, table_name, row_id, after)
  VALUES (
    v_school_id,
    v_actor_id,
    'mark_sheet.forward_to_principal',
    'mark_sheets',
    v_sheet.id::text,
    jsonb_build_object('status', 'forwarded', 'version', coalesce(v_latest_version.version, 1))
  );

  RETURN jsonb_build_object('sheet_id', v_sheet.id, 'status', 'forwarded', 'version', coalesce(v_latest_version.version, 1));
END;
$$;

-- 3. RPC: Publish results to parents (respecting school reportPublishRoles setting)
CREATE OR REPLACE FUNCTION public.publish_mark_sheet_results(
  p_class_id uuid,
  p_evaluation_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_school_id uuid := public.current_school_id();
  v_actor_id uuid := auth.uid();
  v_allowed_roles jsonb;
  v_has_publish_role boolean;
  v_count integer := 0;
BEGIN
  IF v_actor_id IS NULL OR v_school_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT coalesce(settings->'reportPublishRoles', '["principal","vp"]'::jsonb)
  INTO v_allowed_roles
  FROM public.schools
  WHERE id = v_school_id;

  SELECT EXISTS (
    SELECT 1
    FROM public.staff_roles sr
    JOIN public.roles r ON r.id = sr.role_id
    WHERE sr.profile_id = v_actor_id
      AND v_allowed_roles ? r.key
  ) INTO v_has_publish_role;

  IF NOT v_has_publish_role THEN
    RAISE EXCEPTION 'Your role is not permitted to publish results to parents';
  END IF;

  UPDATE public.mark_sheets
  SET status = 'published', updated_at = now()
  WHERE school_id = v_school_id
    AND class_id = p_class_id
    AND (p_evaluation_id IS NULL OR evaluation_id = p_evaluation_id)
    AND status IN ('forwarded', 'published');

  GET DIAGNOSTICS v_count = ROW_COUNT;

  INSERT INTO public.audit_log (school_id, actor_id, action, table_name, row_id, after)
  VALUES (
    v_school_id,
    v_actor_id,
    'results.publish',
    'mark_sheets',
    p_class_id::text,
    jsonb_build_object('evaluation_id', p_evaluation_id, 'published_count', v_count)
  );

  RETURN jsonb_build_object('published_count', v_count, 'published_at', now());
END;
$$;

-- 4. RPC: Verify or flag a lesson submission (DM / VP / Principal)
CREATE OR REPLACE FUNCTION public.verify_lesson(
  p_lesson_id uuid,
  p_status text,
  p_note text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_school_id uuid := public.current_school_id();
  v_actor_id uuid := auth.uid();
  v_lesson public.lessons%ROWTYPE;
BEGIN
  IF v_actor_id IS NULL OR v_school_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF lower(p_status) NOT IN ('verified', 'flagged') THEN
    RAISE EXCEPTION 'Verification status must be verified or flagged';
  END IF;

  IF NOT (public.has_permission('lessons', 'approve') OR public.has_permission('attendance', 'approve')) THEN
    RAISE EXCEPTION 'Only Discipline Master, Vice Principal, or Principal can verify lessons';
  END IF;

  SELECT * INTO v_lesson
  FROM public.lessons
  WHERE id = p_lesson_id AND school_id = v_school_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lesson not found';
  END IF;

  INSERT INTO public.lesson_verifications (school_id, lesson_id, verified_by, status, note, verified_at)
  VALUES (v_school_id, p_lesson_id, v_actor_id, lower(p_status), coalesce(p_note, ''), now())
  ON CONFLICT (lesson_id)
  DO UPDATE SET
    verified_by = EXCLUDED.verified_by,
    status = EXCLUDED.status,
    note = EXCLUDED.note,
    verified_at = now();

  INSERT INTO public.audit_log (school_id, actor_id, action, table_name, row_id, after)
  VALUES (
    v_school_id,
    v_actor_id,
    'lesson.verify',
    'lesson_verifications',
    p_lesson_id::text,
    jsonb_build_object('status', lower(p_status), 'note', coalesce(p_note, ''))
  );

  RETURN jsonb_build_object('lesson_id', p_lesson_id, 'status', lower(p_status), 'verified_at', now());
END;
$$;

-- 5. RPC: Transition payroll run status (draft -> verified -> approved -> paid)
CREATE OR REPLACE FUNCTION public.transition_payroll_status(
  p_run_id uuid,
  p_target_status text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_school_id uuid := public.current_school_id();
  v_actor_id uuid := auth.uid();
  v_run public.payroll_runs%ROWTYPE;
  v_target text := lower(p_target_status);
  v_is_principal boolean;
  v_is_finance boolean;
BEGIN
  IF v_actor_id IS NULL OR v_school_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_run
  FROM public.payroll_runs
  WHERE id = p_run_id AND school_id = v_school_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payroll run not found';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.staff_roles sr JOIN public.roles r ON r.id = sr.role_id
    WHERE sr.profile_id = v_actor_id AND r.key = 'principal'
  ) INTO v_is_principal;

  SELECT EXISTS (
    SELECT 1 FROM public.staff_roles sr JOIN public.roles r ON r.id = sr.role_id
    WHERE sr.profile_id = v_actor_id AND r.key IN ('accountant', 'treasury', 'principal')
  ) INTO v_is_finance;

  IF v_target = 'verified' AND v_run.status = 'draft' THEN
    NULL;
  ELSIF v_target = 'approved' AND v_run.status = 'verified' AND v_is_principal THEN
    NULL;
  ELSIF v_target = 'paid' AND v_run.status = 'approved' AND v_is_finance THEN
    NULL;
  ELSE
    RAISE EXCEPTION 'Invalid payroll transition from % to % for your role', v_run.status, v_target;
  END IF;

  UPDATE public.payroll_runs
  SET
    status = v_target,
    approved_by = CASE WHEN v_target = 'approved' THEN v_actor_id ELSE approved_by END,
    approved_at = CASE WHEN v_target = 'approved' THEN now() ELSE approved_at END,
    updated_at = now()
  WHERE id = p_run_id;

  INSERT INTO public.audit_log (school_id, actor_id, action, table_name, row_id, after)
  VALUES (
    v_school_id,
    v_actor_id,
    'payroll.transition',
    'payroll_runs',
    p_run_id::text,
    jsonb_build_object('from', v_run.status, 'to', v_target)
  );

  RETURN jsonb_build_object('run_id', p_run_id, 'status', v_target);
END;
$$;

-- 6. SQL View: Live dashboard totals per school
CREATE OR REPLACE VIEW public.dashboard_kpis_view
WITH (security_invoker = true) AS
SELECT
  s.id AS school_id,
  (SELECT count(*)::integer FROM public.students st WHERE st.school_id = s.id AND st.status = 'active') AS active_students,
  (SELECT count(*)::integer FROM public.profiles p WHERE p.school_id = s.id AND p.kind = 'staff' AND p.status = 'active') AS active_staff,
  (SELECT coalesce(sum(pm.amount), 0)::bigint FROM public.payments pm WHERE pm.school_id = s.id AND pm.status = 'succeeded') AS total_collected,
  (SELECT coalesce(sum(ar.periods_count), 0)::integer FROM (
    SELECT 1 AS periods_count
    FROM public.attendance_records r
    WHERE r.school_id = s.id AND r.status = 'absent'
  ) ar) AS absent_records_count,
  (SELECT coalesce(sum(l.periods_taught), 0)::integer FROM public.lessons l WHERE l.school_id = s.id) AS total_periods_logged
FROM public.schools s;

GRANT EXECUTE ON FUNCTION public.forward_mark_sheet_to_principal(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.publish_mark_sheet_results(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_lesson(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.transition_payroll_status(uuid, text) TO authenticated;
GRANT SELECT ON public.dashboard_kpis_view TO authenticated;

-- 7. Realtime publication (idempotent)
DO $$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'mark_sheets',
    'lesson_verifications',
    'payroll_runs',
    'payroll_lines'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = v_table
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
    END IF;
  END LOOP;
END $$;
