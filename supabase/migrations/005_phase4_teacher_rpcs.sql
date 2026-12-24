-- =============================================================================
-- Phase 4: Teacher Wiring RPCs, Audit Hooks, Backdating Guards & Realtime
-- =============================================================================

-- 1. Ensure 0..20 bounds on marks exist (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'marks_ca_range_chk'
  ) THEN
    ALTER TABLE public.marks
      ADD CONSTRAINT marks_ca_range_chk CHECK (ca IS NULL OR (ca >= 0 AND ca <= 20));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'marks_exam_range_chk'
  ) THEN
    ALTER TABLE public.marks
      ADD CONSTRAINT marks_exam_range_chk CHECK (exam IS NULL OR (exam >= 0 AND exam <= 20));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'marks_absent_clears_exam_chk'
  ) THEN
    ALTER TABLE public.marks
      ADD CONSTRAINT marks_absent_clears_exam_chk CHECK (NOT exam_absent OR exam IS NULL);
  END IF;
END $$;

-- 2. Helper: count school days (Mon-Fri) strictly after p_from up to p_to
CREATE OR REPLACE FUNCTION public.school_days_between(p_from date, p_to date)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_from >= p_to THEN 0
    ELSE (
      SELECT count(*)::integer
      FROM generate_series(p_from + 1, p_to, interval '1 day') AS d
      WHERE extract(isodow FROM d) BETWEEN 1 AND 5
    )
  END;
$$;

-- 3. RPC: Freeze & send a versioned mark sheet snapshot (v1, v2, ...) and notify VP
CREATE OR REPLACE FUNCTION public.send_mark_sheet_snapshot(
  p_class_id uuid,
  p_subject_id uuid,
  p_evaluation_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_school_id uuid := public.current_school_id();
  v_actor_id uuid := auth.uid();
  v_sheet public.mark_sheets%ROWTYPE;
  v_next_version integer;
  v_snapshot jsonb;
  v_version_row public.mark_sheet_versions%ROWTYPE;
  v_teacher_name text;
  v_vp_id uuid;
  v_notified integer := 0;
BEGIN
  IF v_actor_id IS NULL OR v_school_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT (
    public.is_teacher_of(p_class_id, p_subject_id)
    OR public.has_permission('marks', 'approve')
  ) THEN
    RAISE EXCEPTION 'Not authorized to submit this mark sheet';
  END IF;

  -- Upsert sheet header
  INSERT INTO public.mark_sheets (school_id, class_id, subject_id, evaluation_id, teacher_id, status)
  VALUES (v_school_id, p_class_id, p_subject_id, p_evaluation_id, v_actor_id, 'draft')
  ON CONFLICT (class_id, subject_id, evaluation_id) DO NOTHING;

  SELECT * INTO v_sheet
  FROM public.mark_sheets
  WHERE school_id = v_school_id
    AND class_id = p_class_id
    AND subject_id = p_subject_id
    AND evaluation_id = p_evaluation_id
  FOR UPDATE;

  IF v_sheet.status IN ('forwarded', 'published') THEN
    RAISE EXCEPTION 'This mark sheet is already locked/forwarded to the Principal';
  END IF;

  SELECT coalesce(max(version), 0) + 1 INTO v_next_version
  FROM public.mark_sheet_versions
  WHERE sheet_id = v_sheet.id;

  SELECT jsonb_build_object(
    'sheet_id', v_sheet.id,
    'version', v_next_version,
    'class_id', p_class_id,
    'subject_id', p_subject_id,
    'evaluation_id', p_evaluation_id,
    'submitted_by', v_actor_id,
    'submitted_at', now(),
    'entries', coalesce(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'student_id', m.student_id,
            'ca', m.ca,
            'exam', CASE WHEN m.exam_absent THEN NULL ELSE m.exam END,
            'exam_absent', m.exam_absent,
            'updated_at', m.updated_at
          )
          ORDER BY s.full_name ASC
        )
        FROM public.marks m
        JOIN public.students s ON s.id = m.student_id
        WHERE m.school_id = v_school_id
          AND m.class_id = p_class_id
          AND m.subject_id = p_subject_id
          AND m.evaluation_id = p_evaluation_id
      ),
      '[]'::jsonb
    )
  ) INTO v_snapshot;

  INSERT INTO public.mark_sheet_versions (school_id, sheet_id, version, snapshot, sent_at)
  VALUES (v_school_id, v_sheet.id, v_next_version, v_snapshot, now())
  RETURNING * INTO v_version_row;

  UPDATE public.mark_sheets
  SET status = 'sent', updated_at = now()
  WHERE id = v_sheet.id;

  SELECT full_name INTO v_teacher_name
  FROM public.profiles
  WHERE id = v_actor_id;

  -- Notify all Vice Principals in the school
  FOR v_vp_id IN
    SELECT DISTINCT sr.profile_id
    FROM public.staff_roles sr
    JOIN public.roles r ON r.id = sr.role_id
    JOIN public.profiles p ON p.id = sr.profile_id
    WHERE p.school_id = v_school_id
      AND r.key IN ('vp', 'vice_principal')
  LOOP
    INSERT INTO public.notifications (school_id, profile_id, kind, payload)
    VALUES (
      v_school_id,
      v_vp_id,
      'mark_sheet_sent',
      jsonb_build_object(
        'sheet_id', v_sheet.id,
        'version', v_next_version,
        'class_id', p_class_id,
        'subject_id', p_subject_id,
        'evaluation_id', p_evaluation_id,
        'teacher_name', coalesce(v_teacher_name, 'Teacher'),
        'sent_at', v_version_row.sent_at
      )
    );
    v_notified := v_notified + 1;
  END LOOP;

  INSERT INTO public.audit_log (school_id, actor_id, action, table_name, row_id, after)
  VALUES (
    v_school_id,
    v_actor_id,
    'mark_sheet.send_snapshot',
    'mark_sheet_versions',
    v_version_row.id::text,
    jsonb_build_object('sheet_id', v_sheet.id, 'version', v_next_version, 'notified_vp_count', v_notified)
  );

  RETURN jsonb_build_object(
    'sheet_id', v_sheet.id,
    'version', v_next_version,
    'version_id', v_version_row.id,
    'sent_at', v_version_row.sent_at,
    'notified_vp_count', v_notified
  );
END;
$$;

-- 4. RPC: Save attendance session with weekday + configurable backdating window + DM alert
CREATE OR REPLACE FUNCTION public.save_attendance_session_with_audit(
  p_class_id uuid,
  p_subject_id uuid,
  p_session_date date,
  p_period_id uuid,
  p_records jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_school_id uuid := public.current_school_id();
  v_actor_id uuid := auth.uid();
  v_today_douala date := (now() AT TIME ZONE 'Africa/Douala')::date;
  v_window_days integer := 2;
  v_school_days_back integer;
  v_is_admin boolean;
  v_is_backdated boolean := false;
  v_session public.attendance_sessions%ROWTYPE;
  v_rec jsonb;
  v_student_id uuid;
  v_status text;
  v_absent_count integer := 0;
  v_saved_count integer := 0;
  v_dm_id uuid;
  v_teacher_name text;
BEGIN
  IF v_actor_id IS NULL OR v_school_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  v_is_admin := public.has_permission('attendance', 'approve');
  IF NOT (public.is_teacher_of(p_class_id, p_subject_id) OR v_is_admin) THEN
    RAISE EXCEPTION 'Not authorized to record attendance for this class';
  END IF;

  IF extract(isodow FROM p_session_date) NOT BETWEEN 1 AND 5 THEN
    RAISE EXCEPTION 'Attendance cannot be recorded on weekends';
  END IF;

  IF p_session_date > v_today_douala THEN
    RAISE EXCEPTION 'Attendance cannot be recorded for future dates';
  END IF;

  SELECT coalesce(nullif(settings->>'backdatingWindowDays', '')::integer, 2)
  INTO v_window_days
  FROM public.schools
  WHERE id = v_school_id;

  v_school_days_back := public.school_days_between(p_session_date, v_today_douala);
  IF v_school_days_back > v_window_days AND NOT v_is_admin THEN
    RAISE EXCEPTION 'Backdating is limited to % school day(s). Ask the Discipline Master to update older sessions.', v_window_days;
  END IF;

  v_is_backdated := p_session_date < v_today_douala;

  INSERT INTO public.attendance_sessions (
    school_id, class_id, subject_id, teacher_id, session_date, period_id, marked_at
  )
  VALUES (
    v_school_id, p_class_id, p_subject_id, v_actor_id, p_session_date, p_period_id, now()
  )
  ON CONFLICT (class_id, session_date, period_id)
  DO UPDATE SET
    subject_id = EXCLUDED.subject_id,
    teacher_id = EXCLUDED.teacher_id,
    marked_at = now(),
    updated_at = now()
  RETURNING * INTO v_session;

  -- Store only explicitly marked students ('present' or 'absent'); skip unmarked entries
  FOR v_rec IN SELECT * FROM jsonb_array_elements(coalesce(p_records, '[]'::jsonb))
  LOOP
    v_status := lower(coalesce(v_rec->>'status', ''));
    IF v_status NOT IN ('present', 'absent') THEN
      CONTINUE;
    END IF;
    v_student_id := (v_rec->>'student_id')::uuid;

    INSERT INTO public.attendance_records (
      school_id, session_id, student_id, status, marked_at
    )
    VALUES (
      v_school_id, v_session.id, v_student_id, v_status, now()
    )
    ON CONFLICT (session_id, student_id)
    DO UPDATE SET
      status = EXCLUDED.status,
      marked_at = now(),
      updated_at = now();

    v_saved_count := v_saved_count + 1;
    IF v_status = 'absent' THEN
      v_absent_count := v_absent_count + 1;
    END IF;
  END LOOP;

  -- Notify Discipline Master in real time when absences are recorded
  IF v_absent_count > 0 THEN
    SELECT full_name INTO v_teacher_name
    FROM public.profiles
    WHERE id = v_actor_id;

    FOR v_dm_id IN
      SELECT DISTINCT sr.profile_id
      FROM public.staff_roles sr
      JOIN public.roles r ON r.id = sr.role_id
      JOIN public.profiles p ON p.id = sr.profile_id
      WHERE p.school_id = v_school_id
        AND r.key IN ('dm', 'discipline_master')
    LOOP
      INSERT INTO public.notifications (school_id, profile_id, kind, payload)
      VALUES (
        v_school_id,
        v_dm_id,
        'attendance_absences',
        jsonb_build_object(
          'session_id', v_session.id,
          'class_id', p_class_id,
          'subject_id', p_subject_id,
          'session_date', p_session_date,
          'absent_count', v_absent_count,
          'teacher_name', coalesce(v_teacher_name, 'Teacher'),
          'backdated', v_is_backdated
        )
      );
    END LOOP;
  END IF;

  IF v_is_backdated OR v_absent_count > 0 THEN
    INSERT INTO public.audit_log (school_id, actor_id, action, table_name, row_id, after)
    VALUES (
      v_school_id,
      v_actor_id,
      CASE WHEN v_is_backdated THEN 'attendance.save_backdated' ELSE 'attendance.save' END,
      'attendance_sessions',
      v_session.id::text,
      jsonb_build_object(
        'session_date', p_session_date,
        'school_days_back', v_school_days_back,
        'saved_count', v_saved_count,
        'absent_count', v_absent_count,
        'backdated', v_is_backdated
      )
    );
  END IF;

  RETURN jsonb_build_object(
    'session_id', v_session.id,
    'marked_at', v_session.marked_at,
    'saved_count', v_saved_count,
    'absent_count', v_absent_count,
    'backdated', v_is_backdated
  );
END;
$$;

-- 5. RPC: Submit saved lessons for a month to administration with teacher name & qualification
CREATE OR REPLACE FUNCTION public.submit_lessons_to_admin(
  p_period_month text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_school_id uuid := public.current_school_id();
  v_actor_id uuid := auth.uid();
  v_lesson_ids uuid[];
  v_recipients uuid[];
  v_teacher_name text;
  v_qualification text;
  v_submission public.lesson_submissions%ROWTYPE;
  v_recipient uuid;
BEGIN
  IF v_actor_id IS NULL OR v_school_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT array_agg(id ORDER BY lesson_date ASC)
  INTO v_lesson_ids
  FROM public.lessons
  WHERE school_id = v_school_id
    AND teacher_id = v_actor_id
    AND status = 'saved'
    AND (p_period_month IS NULL OR to_char(lesson_date, 'YYYY-MM') = p_period_month);

  IF v_lesson_ids IS NULL OR array_length(v_lesson_ids, 1) = 0 THEN
    RETURN jsonb_build_object('submitted_count', 0, 'submission_id', NULL);
  END IF;

  SELECT p.full_name, coalesce(sd.education_level, '')
  INTO v_teacher_name, v_qualification
  FROM public.profiles p
  LEFT JOIN public.staff_details sd ON sd.profile_id = p.id
  WHERE p.id = v_actor_id;

  SELECT coalesce(array_agg(DISTINCT sr.profile_id), ARRAY[]::uuid[])
  INTO v_recipients
  FROM public.staff_roles sr
  JOIN public.roles r ON r.id = sr.role_id
  JOIN public.profiles p ON p.id = sr.profile_id
  WHERE p.school_id = v_school_id
    AND r.key IN ('vp', 'vice_principal', 'principal');

  UPDATE public.lessons
  SET status = 'sent', sent_at = now(), updated_at = now()
  WHERE id = ANY(v_lesson_ids);

  INSERT INTO public.lesson_submissions (
    school_id, teacher_id, period_month, lesson_ids, recipients, sent_at
  )
  VALUES (
    v_school_id,
    v_actor_id,
    coalesce(p_period_month, to_char((now() AT TIME ZONE 'Africa/Douala')::date, 'YYYY-MM')),
    v_lesson_ids,
    v_recipients,
    now()
  )
  RETURNING * INTO v_submission;

  FOREACH v_recipient IN ARRAY v_recipients
  LOOP
    INSERT INTO public.notifications (school_id, profile_id, kind, payload)
    VALUES (
      v_school_id,
      v_recipient,
      'lesson_submission',
      jsonb_build_object(
        'submission_id', v_submission.id,
        'period_month', v_submission.period_month,
        'lesson_count', array_length(v_lesson_ids, 1),
        'teacher_id', v_actor_id,
        'teacher_name', coalesce(v_teacher_name, 'Teacher'),
        'qualification', v_qualification,
        'sent_at', v_submission.sent_at
      )
    );
  END LOOP;

  INSERT INTO public.audit_log (school_id, actor_id, action, table_name, row_id, after)
  VALUES (
    v_school_id,
    v_actor_id,
    'lessons.submit',
    'lesson_submissions',
    v_submission.id::text,
    jsonb_build_object(
      'period_month', v_submission.period_month,
      'lesson_count', array_length(v_lesson_ids, 1),
      'teacher_name', coalesce(v_teacher_name, 'Teacher'),
      'qualification', v_qualification
    )
  );

  RETURN jsonb_build_object(
    'submission_id', v_submission.id,
    'submitted_count', array_length(v_lesson_ids, 1),
    'teacher_name', coalesce(v_teacher_name, 'Teacher'),
    'qualification', v_qualification,
    'sent_at', v_submission.sent_at
  );
END;
$$;

-- 6. Grant execute permissions to authenticated users (RPCs enforce RBAC internally)
GRANT EXECUTE ON FUNCTION public.school_days_between(date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.send_mark_sheet_snapshot(uuid, uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_attendance_session_with_audit(uuid, uuid, date, uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_lessons_to_admin(text) TO authenticated;

-- 7. Enable Supabase Realtime publication on Phase 4 event tables (idempotent)
DO $$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'mark_sheet_versions',
    'attendance_records',
    'notifications',
    'lesson_submissions'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = v_table
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
    END IF;
  END LOOP;
END $$;
