-- Savannah Bilingual College (SBC) — Phase 2 Seed Script
-- Safe to run repeatedly (ON CONFLICT DO NOTHING)

INSERT INTO public.schools (id, name, short_name, subtitle, abbreviation, motto, town, region, timezone, status)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'Savannah Bilingual College',
  'Savannah',
  'Bilingual College',
  'SBC',
  'Integrity-Hard work-Excellence',
  'Ngaoundere',
  'Adamawa',
  'Africa/Douala',
  'active'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.sections (id, school_id, type, name, ministry_en, ministry_fr)
VALUES
  ('22222222-2222-2222-2222-222222222201', '11111111-1111-1111-1111-111111111111', 'secondary', 'Secondary Section', 'DELEGATION OF SECONDARY EDUCATION', 'DÉLÉGATION DES ENSEIGNEMENTS SECONDAIRES'),
  ('22222222-2222-2222-2222-222222222202', '11111111-1111-1111-1111-111111111111', 'primary', 'Primary Section', 'DELEGATION OF BASIC EDUCATION', 'DÉLÉGATION DE L''ÉDUCATION DE BASE'),
  ('22222222-2222-2222-2222-222222222203', '11111111-1111-1111-1111-111111111111', 'nursery', 'Nursery Section', 'DELEGATION OF BASIC EDUCATION', 'DÉLÉGATION DE L''ÉDUCATION DE BASE')
ON CONFLICT (school_id, type) DO NOTHING;

INSERT INTO public.academic_years (id, school_id, label, starts_on, ends_on, is_current)
VALUES ('33333333-3333-3333-3333-333333333301', '11111111-1111-1111-1111-111111111111', '2026-2027', '2026-09-07', '2027-06-25', true)
ON CONFLICT (school_id, label) DO NOTHING;

INSERT INTO public.terms (id, school_id, academic_year_id, number, label)
VALUES
  ('33333333-3333-3333-3333-333333333311', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333301', 1, 'Term 1'),
  ('33333333-3333-3333-3333-333333333312', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333301', 2, 'Term 2'),
  ('33333333-3333-3333-3333-333333333313', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333301', 3, 'Term 3')
ON CONFLICT (academic_year_id, number) DO NOTHING;

INSERT INTO public.evaluations (school_id, term_id, number, weight, status)
VALUES
  ('11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333311', 1, 0.50, 'open'),
  ('11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333311', 2, 0.50, 'open'),
  ('11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333312', 3, 0.50, 'open'),
  ('11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333312', 4, 0.50, 'open'),
  ('11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333313', 5, 0.50, 'open'),
  ('11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333313', 6, 0.50, 'open')
ON CONFLICT (term_id, number) DO NOTHING;

-- Periods P1-P9 + breaks (07:30-15:15)
INSERT INTO public.periods (school_id, number, label, starts_at, ends_at, is_break)
VALUES
  ('11111111-1111-1111-1111-111111111111', 1, 'P1', '07:30', '08:15', false),
  ('11111111-1111-1111-1111-111111111111', 2, 'P2', '08:15', '09:00', false),
  ('11111111-1111-1111-1111-111111111111', 1, 'Break 1', '09:00', '09:15', true),
  ('11111111-1111-1111-1111-111111111111', 3, 'P3', '09:15', '10:00', false),
  ('11111111-1111-1111-1111-111111111111', 4, 'P4', '10:00', '10:45', false),
  ('11111111-1111-1111-1111-111111111111', 2, 'Break 2', '10:45', '11:00', true),
  ('11111111-1111-1111-1111-111111111111', 5, 'P5', '11:00', '11:45', false),
  ('11111111-1111-1111-1111-111111111111', 6, 'P6', '11:45', '12:30', false),
  ('11111111-1111-1111-1111-111111111111', 3, 'Lunch', '12:30', '13:00', true),
  ('11111111-1111-1111-1111-111111111111', 7, 'P7', '13:00', '13:45', false),
  ('11111111-1111-1111-1111-111111111111', 8, 'P8', '13:45', '14:30', false),
  ('11111111-1111-1111-1111-111111111111', 9, 'P9', '14:30', '15:15', false)
ON CONFLICT (school_id, number, is_break) DO NOTHING;

-- Grading rules & Grade scale
INSERT INTO public.grading_rules (school_id, pass_mark, exam_minimum, ca_weight, exam_weight)
VALUES ('11111111-1111-1111-1111-111111111111', 10.00, 9.00, 0.20, 0.80)
ON CONFLICT (school_id) DO NOTHING;

INSERT INTO public.grade_scale (school_id, grade, min_score, max_score, remark_en, remark_fr)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'A', 18.00, 20.00, 'Excellent', 'Excellent'),
  ('11111111-1111-1111-1111-111111111111', 'B', 16.00, 17.99, 'Very good', 'Très bien'),
  ('11111111-1111-1111-1111-111111111111', 'C', 14.00, 15.99, 'Good', 'Bien'),
  ('11111111-1111-1111-1111-111111111111', 'D', 12.00, 13.99, 'Satisfactory', 'Assez bien'),
  ('11111111-1111-1111-1111-111111111111', 'E', 10.00, 11.99, 'Fair', 'Passable'),
  ('11111111-1111-1111-1111-111111111111', 'F', 0.00, 9.99, 'Below avg', 'Insuffisant')
ON CONFLICT (school_id, grade) DO NOTHING;

-- 3 Classes & 2+ Subjects
INSERT INTO public.classes (school_id, section_id, name, abbreviation, level, cycle, sort_order)
VALUES
  ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222201', 'Form 1', 'F1', 'Form 1', 'first', 1),
  ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222201', 'Form 4 Science', 'F4 Sc', 'Form 4', 'first', 2),
  ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222201', 'Lower Sixth Science', 'L6 Sc', 'Lower Sixth', 'second', 3)
ON CONFLICT (school_id, abbreviation) DO NOTHING;

INSERT INTO public.subject_groups (id, school_id, key, label_en, label_fr, sort_order)
VALUES
  ('44444444-4444-4444-4444-444444444401', '11111111-1111-1111-1111-111111111111', 'languages', 'Languages', 'Langues', 1),
  ('44444444-4444-4444-4444-444444444402', '11111111-1111-1111-1111-111111111111', 'sciences', 'Sciences and Technology', 'Sciences et Technologie', 2),
  ('44444444-4444-4444-4444-444444444403', '11111111-1111-1111-1111-111111111111', 'social', 'Social Sciences', 'Sciences Sociales', 3),
  ('44444444-4444-4444-4444-444444444404', '11111111-1111-1111-1111-111111111111', 'personal', 'Personal Development', 'Développement Personnel', 4)
ON CONFLICT (school_id, key) DO NOTHING;

INSERT INTO public.subjects (school_id, name, abbreviation, group_id, coefficient)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'Computer Science', 'CSC', '44444444-4444-4444-4444-444444444402', 4.00),
  ('11111111-1111-1111-1111-111111111111', 'Biology', 'BIO', '44444444-4444-4444-4444-444444444402', 4.00)
ON CONFLICT (school_id, abbreviation) DO NOTHING;

-- Permissions catalog
INSERT INTO public.permissions (key, module, description)
VALUES
  ('marks.view', 'marks', 'View marks for assigned classes'),
  ('marks.write', 'marks', 'Enter CA and exam marks for assigned classes'),
  ('sheets.review', 'marks', 'Review submitted mark sheets and computed averages'),
  ('attendance.write', 'attendance', 'Record daily roll call'),
  ('absences.view', 'attendance', 'View school-wide absences and discipline'),
  ('payroll.approve', 'payroll', 'Approve monthly payroll runs'),
  ('rates.view', 'payroll', 'View pay rate cards and teacher salaries'),
  ('fees.view', 'fees', 'View student fee ledgers and payments'),
  ('students.register', 'students', 'Register students and link parent accounts'),
  ('staff.manage', 'staff', 'Manage staff profiles, roles, and assignments'),
  ('settings.manage', 'settings', 'Edit school branding, headers, and policy rules')
ON CONFLICT (key) DO NOTHING;

-- System roles
INSERT INTO public.roles (school_id, key, name, is_system)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'principal', 'Principal', true),
  ('11111111-1111-1111-1111-111111111111', 'vp', 'Vice Principal', true),
  ('11111111-1111-1111-1111-111111111111', 'dm', 'Discipline Master', true),
  ('11111111-1111-1111-1111-111111111111', 'adm', 'Assistant Discipline Master', true),
  ('11111111-1111-1111-1111-111111111111', 'secretary', 'Secretary', true),
  ('11111111-1111-1111-1111-111111111111', 'accountant', 'Accountant', true),
  ('11111111-1111-1111-1111-111111111111', 'teacher', 'Teacher', true),
  ('11111111-1111-1111-1111-111111111111', 'sponsor', 'Sponsor', true),
  ('11111111-1111-1111-1111-111111111111', 'treasury', 'Treasury President', true),
  ('11111111-1111-1111-1111-111111111111', 'parent', 'Parent', true)
ON CONFLICT (school_id, key) DO NOTHING;

-- Seed one profile per role (invited status — activate via WhatsApp code / Edge Function)
INSERT INTO public.profiles (id, school_id, kind, full_name, phone_e164, display_id, status)
VALUES
  ('55555555-5555-5555-5555-555555555501', '11111111-1111-1111-1111-111111111111', 'staff', 'Dr. Ngassa Paul', '+237677102030', 'SBC-ST-0000', 'invited'),
  ('55555555-5555-5555-5555-555555555502', '11111111-1111-1111-1111-111111111111', 'staff', 'Mrs. Ngu Beatrice', '+237671223344', 'SBC-ST-0002', 'invited'),
  ('55555555-5555-5555-5555-555555555503', '11111111-1111-1111-1111-111111111111', 'staff', 'Mr. Eko Samuel', '+237672445566', 'SBC-ST-0003', 'invited'),
  ('55555555-5555-5555-5555-555555555504', '11111111-1111-1111-1111-111111111111', 'staff', 'Ms. Fon Clarisse', '+237673556677', 'SBC-ST-0004', 'invited'),
  ('55555555-5555-5555-5555-555555555505', '11111111-1111-1111-1111-111111111111', 'staff', 'Mr. Bate Richard', '+237674667788', 'SBC-ST-0005', 'invited'),
  ('55555555-5555-5555-5555-555555555506', '11111111-1111-1111-1111-111111111111', 'staff', 'Tabe Michael', '+237670123456', 'SBC-ST-0001', 'invited'),
  ('55555555-5555-5555-5555-555555555507', '11111111-1111-1111-1111-111111111111', 'sponsor', 'Mme. Amadou Amina', '+237699112233', 'SBC-SP-0001', 'invited'),
  ('55555555-5555-5555-5555-555555555508', '11111111-1111-1111-1111-111111111111', 'sponsor', 'Alhaji Bello Usman', '+237699445566', 'SBC-SP-0002', 'invited'),
  ('55555555-5555-5555-5555-555555555509', '11111111-1111-1111-1111-111111111111', 'parent', 'Mme. Lawan Fatima', '+237675889900', 'SBC-PA-0001', 'invited')
ON CONFLICT (phone_e164) DO NOTHING;

-- One default fee structure (First cycle 162,500 FCFA, 40/30/30)
INSERT INTO public.fee_structures (school_id, section_id, cycle, academic_year_id, total)
VALUES ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222201', 'first', '33333333-3333-3333-3333-333333333301', 162500)
ON CONFLICT (section_id, cycle, academic_year_id) DO NOTHING;

-- Five selectable report card templates (Addendum 4)
INSERT INTO public.report_card_templates (key, name, config, is_system)
VALUES
  ('classic', 'Classic Official', '{"titleColor":"#2c3a4e","barColor":"#3b4a8a","bandColor":"#c6d9eb"}', true),
  ('emerald', 'Modern Emerald', '{"titleColor":"#065f46","barColor":"#065f46","bandColor":"#d1fae5"}', true),
  ('print_saver', 'Print Saver (B&W)', '{"titleColor":"#111827","barColor":"#374151","bandColor":"#f3f4f6"}', true),
  ('departments', 'Departments Color', '{"titleColor":"#1e3a8a","barColor":"#1e3a8a","bandColor":"#e0e7ff"}', true),
  ('elegant_serif', 'Elegant Serif', '{"titleColor":"#1e293b","barColor":"#1e293b","bandColor":"#fef3c7"}', true)
ON CONFLICT (key) DO NOTHING;
