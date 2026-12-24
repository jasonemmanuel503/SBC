-- Phase 2 RLS & Trigger Verification Tests
-- Run in Supabase SQL Editor or via psql against a staging database after migrations + seed.sql.
-- Wrapped in BEGIN ... ROLLBACK so zero test data persists.

BEGIN;

-- 1. Verify immutable school abbreviation trigger
DO $$
BEGIN
  UPDATE public.schools SET abbreviation = 'NEW' WHERE id = '11111111-1111-1111-1111-111111111111';
  RAISE EXCEPTION 'FAIL: school abbreviation update should have been blocked';
EXCEPTION WHEN OTHERS THEN
  IF SQLERRM NOT LIKE '%cannot be changed%' THEN RAISE; END IF;
  RAISE NOTICE 'PASS: school abbreviation immutability enforced';
END $$;

-- 2. Verify sequential display_id generator
DO $$
DECLARE v_id text;
BEGIN
  v_id := public.next_display_id('11111111-1111-1111-1111-111111111111', 'student', '26');
  IF v_id NOT LIKE 'SBC-26-%' THEN
    RAISE EXCEPTION 'FAIL: unexpected display_id %', v_id;
  END IF;
  RAISE NOTICE 'PASS: generated display_id = %', v_id;
END $$;

-- 3. Verify lesson lock trigger blocks changing title/periods/date after insert
DO $$
DECLARE
  v_class uuid;
  v_subj uuid;
  v_lesson uuid;
BEGIN
  SELECT id INTO v_class FROM public.classes WHERE abbreviation = 'F1' LIMIT 1;
  SELECT id INTO v_subj FROM public.subjects WHERE abbreviation = 'CSC' LIMIT 1;

  INSERT INTO public.lessons (school_id, teacher_id, class_id, subject_id, lesson_date, periods_taught, title, objectives)
  VALUES ('11111111-1111-1111-1111-111111111111', '55555555-5555-5555-5555-555555555506', v_class, v_subj, '2026-12-14', 2, 'Intro to Algorithms', '- Define algorithm')
  RETURNING id INTO v_lesson;

  -- Allowed update: objectives only (sets edited_at)
  UPDATE public.lessons SET objectives = '- Define algorithm\n- Draw flowchart' WHERE id = v_lesson;

  -- Forbidden update: changing title
  BEGIN
    UPDATE public.lessons SET title = 'Hacked Title' WHERE id = v_lesson;
    RAISE EXCEPTION 'FAIL: lesson title update should have been blocked';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE '%Locked lesson fields%' THEN RAISE; END IF;
    RAISE NOTICE 'PASS: lesson lock trigger blocks locked field edits';
  END;

  -- Forbidden delete after status = 'sent'
  UPDATE public.lessons SET status = 'sent' WHERE id = v_lesson;
  BEGIN
    DELETE FROM public.lessons WHERE id = v_lesson;
    RAISE EXCEPTION 'FAIL: deleting sent lesson should have been blocked';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE '%Sent lessons cannot be deleted%' THEN RAISE; END IF;
    RAISE NOTICE 'PASS: lesson trigger blocks deleting sent lessons';
  END;
END $$;

-- 4. Verify cross-school isolation under authenticated JWT
DO $$
DECLARE v_count integer;
BEGIN
  PERFORM set_config('request.jwt.claims', '{"sub":"55555555-5555-5555-5555-555555555506","school_id":"99999999-9999-9999-9999-999999999999","role":"authenticated"}', true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO v_count FROM public.schools WHERE id = '11111111-1111-1111-1111-111111111111';
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FAIL: cross-school read leaked % row(s)', v_count;
  END IF;
  RAISE NOTICE 'PASS: cross-school isolation blocked school read';
END $$;

ROLLBACK;
