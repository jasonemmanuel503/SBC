-- Savannah School Platform — Multi-Tenant PostgreSQL / Supabase Migration
-- Covers Secondary (active first), Primary, and Nursery sections with strict school_id RLS.
-- Run inside your Supabase SQL Editor when connecting a live Supabase project.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper functions reading authenticated user metadata from Supabase JWT claims
CREATE OR REPLACE FUNCTION public.auth_school_id()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(auth.jwt() ->> 'school_id', '')::uuid;
$$;

CREATE OR REPLACE FUNCTION public.auth_has_role(target_role text)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(
    (auth.jwt() -> 'roles') ? target_role
    OR (auth.jwt() ->> 'role') = target_role,
    false
  );
$$;

-- 1. Schools (tenants)
CREATE TABLE IF NOT EXISTS public.schools (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  short_name text NOT NULL,
  subtitle text NOT NULL DEFAULT 'Bilingual College',
  abbr text NOT NULL UNIQUE CHECK (char_length(abbr) BETWEEN 2 AND 6),
  town text NOT NULL,
  region text NOT NULL,
  motto text NOT NULL,
  logo_storage_path text,
  palette text NOT NULL DEFAULT 'emerald',
  academic_year text NOT NULL DEFAULT '2026-2027',
  pass_mark numeric(4,2) NOT NULL DEFAULT 10.00,
  min_exam_mark numeric(4,2) NOT NULL DEFAULT 9.00,
  ca_weight numeric(4,2) NOT NULL DEFAULT 0.20,
  exam_weight numeric(4,2) NOT NULL DEFAULT 0.80,
  scheduled_hours_per_term integer NOT NULL DEFAULT 672,
  extra_period_rule text NOT NULL DEFAULT 'above_contract' CHECK (extra_period_rule IN ('above_contract', 'always', 'never')),
  extra_period_default_rate integer NOT NULL DEFAULT 2500,
  official_header_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  policy_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  sections_enabled text[] NOT NULL DEFAULT ARRAY['secondary']::text[],
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'setup', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Sections
CREATE TABLE IF NOT EXISTS public.sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  key text NOT NULL CHECK (key IN ('secondary', 'primary', 'nursery')),
  label_en text NOT NULL,
  label_fr text NOT NULL,
  header_override_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  enabled boolean NOT NULL DEFAULT true,
  UNIQUE (school_id, key)
);

-- 3. Users & Roles
CREATE TABLE IF NOT EXISTS public.app_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_uid uuid UNIQUE,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  code text NOT NULL,
  full_name text NOT NULL,
  phone text NOT NULL,
  email text,
  pin_hash text,
  contract_type text CHECK (contract_type IN ('Permanent', 'Part-time', 'Admin', 'Sponsor', 'Parent')),
  qualification text,
  activated boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'On leave', 'Suspended', 'Invitation pending')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, phone),
  UNIQUE (school_id, code)
);

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  role_key text NOT NULL CHECK (
    role_key IN ('principal','vp','dm','adm','secretary','accountant','teacher','sponsor','treasury','parent','platform')
  ),
  UNIQUE (user_id, role_key)
);

-- 4. Classes, Subjects, Students
CREATE TABLE IF NOT EXISTS public.subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  section_key text NOT NULL DEFAULT 'secondary',
  name text NOT NULL,
  abbr text NOT NULL,
  subject_group text NOT NULL CHECK (subject_group IN ('languages','sciences','social','personal')),
  default_coef numeric(4,2) NOT NULL DEFAULT 2.00
);

CREATE TABLE IF NOT EXISTS public.classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  section_key text NOT NULL DEFAULT 'secondary',
  name text NOT NULL,
  level_group text NOT NULL,
  class_master_id uuid REFERENCES public.app_users(id) ON DELETE SET NULL,
  capacity integer NOT NULL DEFAULT 45,
  term_fee integer NOT NULL DEFAULT 0,
  annual_fee integer NOT NULL DEFAULT 0,
  subject_coefs_json jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  matricule text NOT NULL,
  gov_matricule text,
  full_name text NOT NULL,
  dob date NOT NULL,
  pob text NOT NULL,
  gender char(1) NOT NULL CHECK (gender IN ('M','F')),
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  parent_id uuid REFERENCES public.app_users(id) ON DELETE SET NULL,
  address text,
  status text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active','Transferred','Graduated')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, matricule)
);

-- 5. Marks, Lessons, Attendance, Discipline
CREATE TABLE IF NOT EXISTS public.mark_sheets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL REFERENCES public.app_users(id) ON DELETE RESTRICT,
  term smallint NOT NULL CHECK (term BETWEEN 1 AND 3),
  evaluation smallint NOT NULL CHECK (evaluation BETWEEN 1 AND 6),
  status text NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft','Sent to VP','Sent to Principal','Locked')),
  submitted_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (class_id, subject_id, evaluation)
);

CREATE TABLE IF NOT EXISTS public.mark_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  sheet_id uuid NOT NULL REFERENCES public.mark_sheets(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  ca numeric(4,2) CHECK (ca IS NULL OR (ca >= 0 AND ca <= 20)),
  exam numeric(4,2) CHECK (exam IS NULL OR (exam >= 0 AND exam <= 20)),
  exam_absent boolean NOT NULL DEFAULT false,
  UNIQUE (sheet_id, student_id)
);

CREATE TABLE IF NOT EXISTS public.lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  lesson_date date NOT NULL,
  period_codes text[] NOT NULL,
  title text NOT NULL,
  objectives text NOT NULL DEFAULT '',
  covered_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'Saved' CHECK (status IN ('Saved','Sent')),
  edited boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.absences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  subject_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  teacher_id uuid REFERENCES public.app_users(id) ON DELETE SET NULL,
  absence_date date NOT NULL,
  period_codes text[] NOT NULL,
  periods_count integer NOT NULL DEFAULT 1,
  justified boolean NOT NULL DEFAULT false,
  reason text
);

-- 6. Fees, Mobile Money / Bank Payments, Payroll
CREATE TABLE IF NOT EXISTS public.fee_installments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  label text NOT NULL,
  due_date date NOT NULL,
  amount integer NOT NULL CHECK (amount >= 0),
  paid_amount integer NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  status text NOT NULL DEFAULT 'Upcoming' CHECK (status IN ('Paid','Partial','Upcoming','Overdue'))
);

CREATE TABLE IF NOT EXISTS public.fee_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.app_users(id) ON DELETE SET NULL,
  receipt_no text NOT NULL,
  amount integer NOT NULL CHECK (amount > 0),
  method text NOT NULL CHECK (method IN ('MTN MoMo','Orange Money','AFG Bank','Cash','Bank Transfer')),
  provider_reference text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Confirmed','Failed')),
  paid_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, receipt_no)
);

CREATE TABLE IF NOT EXISTS public.payment_webhook_events (
  event_id text PRIMARY KEY,
  provider text NOT NULL,
  payload_json jsonb NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payroll_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
  month text NOT NULL,
  base_salary integer NOT NULL DEFAULT 0,
  periods_taught integer NOT NULL DEFAULT 0,
  contract_periods integer NOT NULL DEFAULT 0,
  extra_periods integer NOT NULL DEFAULT 0,
  extra_period_rate integer NOT NULL DEFAULT 0,
  deductions integer NOT NULL DEFAULT 0,
  net_pay integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft','Awaiting approval','Approved','Paid')),
  UNIQUE (school_id, staff_id, month)
);

-- 7. Compiled Report Cards & Files (Storage bucket metadata)
CREATE TABLE IF NOT EXISTS public.report_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  academic_year text NOT NULL,
  term smallint CHECK (term IS NULL OR term BETWEEN 1 AND 3),
  is_annual boolean NOT NULL DEFAULT false,
  report_no text NOT NULL,
  term_avg numeric(4,2),
  class_rank integer,
  combined_rank integer,
  class_master_obs text DEFAULT '',
  principal_obs text DEFAULT '',
  pdf_storage_path text,
  status text NOT NULL DEFAULT 'Generated',
  published_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.school_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  owner_user_id uuid REFERENCES public.app_users(id) ON DELETE SET NULL,
  bucket text NOT NULL DEFAULT 'school-assets',
  storage_path text NOT NULL UNIQUE,
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL,
  category text NOT NULL CHECK (category IN ('logo','staff_doc','staff_photo','report_pdf','receipt_pdf')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 8. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_students_school_class ON public.students(school_id, class_id);
CREATE INDEX IF NOT EXISTS idx_mark_sheets_school_term ON public.mark_sheets(school_id, term, class_id);
CREATE INDEX IF NOT EXISTS idx_lessons_teacher_date ON public.lessons(school_id, teacher_id, lesson_date DESC);
CREATE INDEX IF NOT EXISTS idx_absences_student ON public.absences(school_id, student_id, absence_date DESC);
CREATE INDEX IF NOT EXISTS idx_payments_student ON public.fee_payments(school_id, student_id, paid_at DESC);

-- 9. Strict Multi-Tenant Row Level Security (RLS)
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mark_sheets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mark_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.absences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_installments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fee_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payroll_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_files ENABLE ROW LEVEL SECURITY;

-- Tenant isolation policies (users can only access rows belonging to their school_id)
CREATE POLICY tenant_isolation_schools ON public.schools
  FOR SELECT USING (id = public.auth_school_id() OR public.auth_has_role('platform'));

CREATE POLICY tenant_isolation_sections ON public.sections
  FOR ALL USING (school_id = public.auth_school_id()) WITH CHECK (school_id = public.auth_school_id());

CREATE POLICY tenant_isolation_users ON public.app_users
  FOR SELECT USING (school_id = public.auth_school_id());

CREATE POLICY tenant_isolation_classes ON public.classes
  FOR ALL USING (school_id = public.auth_school_id()) WITH CHECK (school_id = public.auth_school_id());

CREATE POLICY tenant_isolation_subjects ON public.subjects
  FOR ALL USING (school_id = public.auth_school_id()) WITH CHECK (school_id = public.auth_school_id());

CREATE POLICY tenant_isolation_students ON public.students
  FOR SELECT USING (
    school_id = public.auth_school_id()
    AND (
      NOT public.auth_has_role('parent')
      OR parent_id = (SELECT id FROM public.app_users WHERE auth_uid = auth.uid() LIMIT 1)
    )
  );

CREATE POLICY tenant_write_students ON public.students
  FOR INSERT WITH CHECK (
    school_id = public.auth_school_id()
    AND (public.auth_has_role('principal') OR public.auth_has_role('vp') OR public.auth_has_role('secretary'))
  );

CREATE POLICY tenant_isolation_marks ON public.mark_sheets
  FOR ALL USING (school_id = public.auth_school_id()) WITH CHECK (school_id = public.auth_school_id());

CREATE POLICY tenant_isolation_mark_entries ON public.mark_entries
  FOR ALL USING (school_id = public.auth_school_id()) WITH CHECK (school_id = public.auth_school_id());

CREATE POLICY tenant_isolation_lessons ON public.lessons
  FOR ALL USING (school_id = public.auth_school_id()) WITH CHECK (school_id = public.auth_school_id());

CREATE POLICY tenant_isolation_absences ON public.absences
  FOR ALL USING (school_id = public.auth_school_id()) WITH CHECK (school_id = public.auth_school_id());

CREATE POLICY tenant_isolation_installments ON public.fee_installments
  FOR SELECT USING (school_id = public.auth_school_id());

CREATE POLICY tenant_isolation_payments ON public.fee_payments
  FOR SELECT USING (school_id = public.auth_school_id());

CREATE POLICY tenant_isolation_payroll ON public.payroll_lines
  FOR SELECT USING (
    school_id = public.auth_school_id()
    AND (
      public.auth_has_role('principal')
      OR public.auth_has_role('accountant')
      OR public.auth_has_role('treasury')
      OR staff_id = (SELECT id FROM public.app_users WHERE auth_uid = auth.uid() LIMIT 1)
    )
  );

CREATE POLICY tenant_isolation_report_cards ON public.report_cards
  FOR SELECT USING (
    school_id = public.auth_school_id()
    AND (NOT public.auth_has_role('parent') OR published_at IS NOT NULL)
  );

CREATE POLICY tenant_isolation_files ON public.school_files
  FOR ALL USING (school_id = public.auth_school_id()) WITH CHECK (school_id = public.auth_school_id());

-- Storage bucket note:
-- Create a private bucket named 'school-assets' in Supabase Storage and apply equivalent
-- school_id prefix checks: (storage.foldername(name))[1] = (auth.jwt() ->> 'school_id').
