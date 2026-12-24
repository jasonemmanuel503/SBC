# Gemini Build Pack - School Platform

Secondary section first. Built from the attached prototype (school-app-prototype.html).

## READ FIRST - files and paste order

Give Gemini these files and messages, in this order:

1. ATTACH to the Google AI Studio app: (a) reference-kit.zip (screenshots of every key screen, the five report card designs, report-card-reference.html, design-tokens.json) and (b) school-app-prototype.html (the clickable prototype, for behavior and wording).
2. PASTE the MASTER CONTEXT as one block: PART A + ADDENDUM 1 + ADDENDUM 2 + ADDENDUM 3 + ADDENDUM 4 (all at the end of this file). The addenda are part of the master context and override Part A where they conflict. Gemini should answer only 'Ready'.
3. PASTE ONE phase at a time, in order (Phase 1, 2, 3, 4, 5, 5B, 6, 7). Test it, approve it, then continue. Never paste two phases together.
4. After every phase, ask Gemini to commit to GitHub with the message 'Phase N: name' and to answer: Done / Not done / Questions / How to test.
5. After building each screen, Gemini must take its own screenshot at the same width as the reference screenshot (1280 px desktop, 390 px phone), compare it with the target and fix every visible difference before moving on.
6. If Gemini loses track, paste the master context again, then the current phase again.

Phases: 1 UI with mock data - 2 Backend foundation - 3 Administration wiring - 4 Teacher wiring - 5 Reports and dashboards - 5B Report cards (real calculations, PDF, designs) - 6 Parents and payments - 7 Offline, PWA and Android - 8 Later (AI lesson preparation, primary and nursery sections, annual report card).

### What changed since the first version of this pack
- Official header: English block on the LEFT, French on the RIGHT, upright text (Addendum 1).
- Report cards reproduced from the school's real card, compiled automatically from teacher sheets, generated and downloaded as PDF (Addenda 1 to 3).
- Five selectable report card designs with customization (Addendum 4).
- Section order everywhere: Secondary first, then Primary, then Nursery.
- Open decisions 2 and 3 are resolved (see the list at the end).

### Architecture decision (locked)

One React web codebase (Vite + TypeScript) that runs in desktop browsers and installs on Android phones as a PWA, then is wrapped with Capacitor for the Google Play Store. Backend: Supabase. Charts: Recharts. We do NOT build a separate React Native app. One codebase means less to maintain, Recharts works everywhere, and Gemini copes better with one project than two.

---

# PART A - MASTER CONTEXT (paste first)

## A1. Your role

You are a senior SaaS engineer and product designer. You are building a multi-school management platform that many schools will buy and customize. We work phase by phase. Never build beyond the current phase. Never invent business rules: if something is unclear, list your questions at the end of your reply instead of guessing. The attached prototype is the visual and behavioral reference. Its code is messy, so do not copy its code structure. Reproduce its screens, copy, spacing, colors and interactions with clean, modular, typed code.

## A2. Product in one paragraph

A school platform for Cameroon. Teachers record marks, roll calls and lessons on their phones. The administration (Principal, Vice Principal, Discipline Master, Secretary, Accountant) receives clean, print-ready sheets on computers. Sponsors see revenue and enrollment. Parents see their children and pay school fees in installments by mobile money. Every school is a separate tenant with its own logo, motto, colors, abbreviation, staff, classes and fees. We start with the SECONDARY section. The data model must already allow nursery and primary sections later.

## A3. Tenancy and hierarchy

- Platform owner (us) creates schools. Each school is a tenant.

- School > Section (secondary, primary, nursery; we build secondary first) > Class > Student.

- Sponsors sit above the sections and have read-only executive dashboards. The Treasury President also approves payroll.

- Every table carries school_id. A user can never read or write another school's data (enforced by Row Level Security, not only by the UI).

- Each school has a unique abbreviation (2 to 6 letters, for example SBC for Savannah Bilingual College). It is checked for uniqueness across the platform and can never change after creation.

## A4. Environment facts

- Country: Cameroon. Timezone Africa/Douala (UTC+1). Currency FCFA (XAF). Languages: English and French (full i18n from day one).

- School week: Monday to Friday. School day 07:30 to 15:15.

- Default timetable (editable per school): P1 07:30-08:15, P2 08:15-09:00, break 09:00-09:15, P3 09:15-10:00, P4 10:00-10:45, break 10:45-11:00, P5 11:00-11:45, P6 11:45-12:30, lunch 12:30-13:00, P7 13:00-13:45, P8 13:45-14:30, P9 14:30-15:15. One period (1P) = 45 minutes.

- Connectivity is poor. Teachers mostly use low-cost Android phones. The administration uses computers. Many users are not technical: keep every flow short and obvious.

- No budget for SMS. Verification uses WhatsApp codes (see auth rules).

## A5. Roles

Principal (school super admin), Vice Principal, Discipline Master, Assistant Discipline Master, Secretary, Accountant, Teacher (permanent or part-time), Sponsor, Treasury President, Parent, Platform Owner.

- One person can hold several roles (for example a teacher who is also Discipline Master). They get a role switcher.

- Permissions belong to roles and are editable by the Principal (module by module: view, create, edit, approve). A user only sees the menus and data their roles allow. Examples: Discipline Master never sees finances; Accountant never sees marks; only Principal, Accountant, sponsors see pay rates; each teacher sees only their own pay.

- The Principal creates all school staff accounts. The platform owner creates the school, the Principal's account and the sponsors' accounts.

## A6. Locked business rules (do not change, do not ask again)

### Marks

- Each evaluation mark has two parts: CA out of 20 (weight 20%) and Exam out of 20 (weight 80%).

- Average = CA x 0.2 + Exam x 0.8, out of 20, shown with 2 decimals.

- Input accepts 0 to 20 (decimals allowed). Anything above 20 is blocked.

- 6 evaluations per academic year, 2 per term, 3 terms: Term 1 = Evaluation 1 and 2, Term 2 = Evaluation 3 and 4, Term 3 = Evaluation 5 and 6.

- The teacher's marks sheet shows ONLY CA and Exam boxes (no average, no pass/fail column). The average appears only on the Vice Principal's copy.

- Pass mark: 10/20 or more passes, below 10 fails. This default is configurable per school (to favor students).

- Optional minimum exam mark (default 9): a student whose exam is below it fails even if the average is 10 or more. The school can change or turn it off.

- Absent from exam: the teacher flags the student (small A button next to the exam box). The box shows ABS. Absent students are excluded from pass rate and class average.

- Class result (per subject, class, evaluation): pass rate = passed / students with complete marks x 100; fail rate = the rest; class average = mean of student averages; 'sat the exam' = n / N.

- Grade bands for each CA and Exam box (soft tints, NOT bright): below 10 red tint 'Not acquired'; 10 to 12.99 orange tint 'Nearly acquired'; 13 to 14.99 golden tint 'Acquired'; 15 and above green tint 'Excellent'. Cut-offs and labels (English and French) are editable per school. The labels are placeholders until the school confirms the official CBA wording. Number always visible inside the box with a small '/20' suffix.

### Mark sheet flow

1.  Teacher marks a class sheet (auto-saved) and presses 'Send to Vice Principal'. Each send creates a frozen, versioned snapshot.

2.  The VP sees the sheet with CA, Exam and the Average column, plus class stats and the exam attendance line.

3.  The VP forwards it to the Principal unchanged (button 'Send to Principal').

4.  Publishing results to parents is a separate explicit action (open decision, see the end of Phase 5).

### Printed sheets

- A4 or A5, landscape by default. Everything sent to the administration must be print-ready and exportable to PDF and Excel (no Word).

- Header: see ADDENDUM 1 (English block LEFT, French block RIGHT, upright serif text, ***** separators, logo + motto + academic year in the center). Everything is editable per school in settings. Anything written here about italics or French-left is OBSOLETE.

- Below the header: title line (sheet name, class, term, evaluation, teacher, year). Then the exam attendance line: either 'Registered: 14 - Present: 14 (all students sat the exam)' or 'Registered: 14 - Present: 12 - Absent: 2 (names)'. Then a bordered table, then a footer with pass rate, class average and a signature line.

### Periods, lessons, statistics

- Teaching time is counted in periods and written like '2P'. Hours = periods x 45 min.

- The administration assigns each teacher their classes, subjects and monthly periods per class. Teachers see this read-only. Subjects and classes are shown as abbreviations (CSC, BIO, F1, L6 Sc).

- A lesson has: subject, class, date, title, module, objectives (bullet points: first line gets a bullet automatically and Enter starts a new bulleted line), what was covered (blocks of optional subtitle + notes, with 'Add subtitle'), periods taught (1P to 6P). Button 'Save lesson' saves it (status Saved).

- After saving, title, class, subject, date and periods are LOCKED forever (database trigger, not only UI) to prevent cheating. Only objectives and covered notes can be edited (marked 'edited'). Delete is allowed only while the lesson is not sent.

- The Statistics tab is read-only and lists all saved lessons. One button 'Send to administration' sends all Saved lessons to the Vice Principal and the Principal with the teacher's name and qualification. Admins can expand each lesson or export it. Edits after sending stay visible to admins with an 'edited' flag.

### Attendance (roll call)

- Per teacher, per class session (date + period). The teacher picks subject, class, date and period (default: current period). Weekdays only. Backdating allowed only inside a school-defined window (default 2 school days) and always audited.

- Each student has two boxes: P (present) turns solid green with a check, A (absent) turns solid red with a check. Tap again to clear. 'All present' button fills unmarked students. Auto-saves on every tap; marked_at timestamp stored.

- Every absence counts 1 period (45 min). The app adds them up automatically per student per month. The Discipline Master sees all classes daily and a monthly report: per student total periods and time missed, with date, period and time range, subject, teacher, marked_at. Printable.

### Payroll

- Permanent teacher: monthly base salary + extra periods x extra-period rate. Part-time teacher: periods x flat rate per period.

- The Principal defines rate cards (for example 'Permanent - Master's') and assigns them to teachers, with optional per-teacher override and an effective-from date. Rate history is kept; past payroll never changes.

- Monthly flow: teacher logs lessons -> Discipline Master / Vice Principal verifies periods -> Principal approves -> Accountant and Treasury President pay. Teachers see a live estimate and a 'pending payment' card on their home.

- OPEN DECISION: exact definition of 'extra periods' (beyond the assigned monthly periods?). Make it a school setting. Do not guess.

### Fees

- Fee structure per section, cycle and academic year (sample: first cycle 162,500 FCFA, second cycle 192,500 FCFA, plus extras). Installment plan per structure (sample: 40% / 30% / 30%).

- Payments are an append-only ledger (amount, method, date, reference, who recorded). Balance = structure - sum of payments. Never store 'amount paid' as one editable number.

- Methods: MTN MoMo, Orange Money (through an aggregator; Futura Pay is already used by the school), cash at school, bank. Provider code must sit behind an adapter interface.

### Students and parents

- Parents do NOT sign up or send link requests. The Principal, Vice Principal or Secretary registers a student with ONE common form: full name, date of birth, class, previous school, registered date, previous average (/20), parent full name, parent contact, parent address (locality).

- The system normalizes the parent's phone number (+237). If a parent with that number exists, the child is added to that parent's account. If not, a parent account is created (status invited) and the parent later activates it. One parent account can hold many children in different classes (different sections too).

- The form shows a live hint under the phone field: existing parent (name, number of children) or new parent, with a warning if the typed name differs from the account holder.

- Registration saves who registered the child and when.

### IDs

- Staff ABBR-ST-0001, parents ABBR-PA-0001, sponsors ABBR-SP-0001, students ABBR-YY-0001 (YY = enrollment year). Sequential per school and type. These are display IDs; the database keeps its own UUID keys.

### Authentication (no SMS)

- The school registers the phone number. First login: user enters the phone, receives a 4-digit code on WhatsApp (bold code, short standard message with the school name where Meta allows it, expiry 10 minutes, max 5 attempts), then sets a PIN. Teachers and parents: 4-digit PIN. Principal, admin roles, sponsors, Treasury President: 6-digit PIN. Block easy PINs (1234, 0000, repeated digits).

- Fallback when WhatsApp is unavailable: a one-time activation code shown to the Principal (or platform owner), shareable by WhatsApp link or printable slips.

- Login = phone + PIN. 5 wrong tries lock the account for 15 minutes. Devices stay signed in.

- PINs are stored hashed with a slow algorithm (bcrypt or argon2) plus a server-side secret (pepper). Never plain SHA-256. Reuse Supabase Auth hashing by combining the PIN with a server secret inside an Edge Function.

- Forgot PIN: WhatsApp code, or the Principal taps Reset PIN on the staff profile.

- The Principal account is created by the platform owner when the school is created. Sponsors are created by the platform owner. Welcome card after login: name, then 'Role - ABBR' and ID.

### Branding and settings (per school)

Logo (max 1 MB), motto, school name, abbreviation (locked), colors (presets Emerald, Navy, Burgundy, Indigo or custom primary), official header lines (French and English), marks rules (pass mark, exam minimum, band cut-offs and labels), timetable periods, academic years/terms/evaluations, backdating window, ID formats, extra-period rule.

## A7. Design system (follow the prototype exactly)

- Light theme ONLY. Font: Inter (Jost acceptable as alternative setting). Icons: react-icons, Lucide set (react-icons/lu), one family everywhere.

- Style: clean white backgrounds, white cards (1px border #e3ebe8, radius 16-18), soft tinted badges, deep rich emerald hero and KPI cards (gradient from #064e3b to #065f46). Modern, calm, professional, like Dribbble/Figma dashboards. Not toy-like.

- Tokens (CSS variables, themeable per school): primary #065f46, primary-deep #064e3b, tint #ecfdf5, tint-2 #d1fae5, ink #0b1f1a, muted #5b6b66, line #e3ebe8, page background #f5f8f7, amber #b45309, rose #9f1239, blue #1e3a8a. Presets: Navy #1e3a8a / #172554, Burgundy #9f1239 / #4c0519, Indigo #4338ca / #312e81.

- Grade tints: red bg #fde8ec border #f5c2cd text #9f1239; orange bg #ffeedd border #f8d2ac text #9a3412; gold bg #fdf4cf border #f1e08c text #854d0e; green bg #ddf5ea border #aee1c8 text #065f46.

- Attendance boxes: present solid #047857, absent solid #be123c, white check.

- NO native dropdowns anywhere. Every choice list is an overlay: centered on screen, blurred backdrop (not fully blurred), higher z-index, a close (X) button, closes on outside click, scrolls inside if long.

- Everything saves automatically (no Save buttons for field edits). Show a small indicator: 'Saving...' then 'All changes saved'. Explicit buttons only for actions with consequences: Send, Register, Create staff, Log lesson, Pay, Forward.

- Layout: desktop = collapsible left sidebar (236px / 68px) + top bar. Mobile = bottom tab bar (4 items), slide-in drawer with all pages, name, role, Log out. Top bar always has menu button, page title, bell, name + phone, avatar (opens Account overlay with Log out). Log out returns to the landing page. Touch targets at least 44px. No phone mockup frames: the app itself is responsive.

- Teacher marks sheet: sticky filter chips (year, term, evaluation, subject, class) that open overlays; collapsible sticky search with autocomplete suggestions (typing 'Mu' lists matching students; tapping one filters and focuses the CA box).

## A8. Technical stack (locked)

React 18 + TypeScript (strict), Vite, React Router, Tailwind CSS (tokens via CSS variables), Recharts, react-icons, react-i18next (en, fr), TanStack Query (server state), Zustand (small UI state), Dexie (IndexedDB offline queue), Zod (validation), date-fns-tz. PWA: vite-plugin-pwa. Android: Capacitor. Backend: Supabase (Postgres, Auth, Storage, Realtime, Edge Functions). Exports: ExcelJS for .xlsx, print CSS with @page for A4/A5 PDF. Do NOT use Next.js, Redux, or React Native.

Suggested structure: src/app (router, providers), src/components/ui (design system), src/components/layout, src/features/\<module> (marks, attendance, lessons, staff, students, fees, payroll, reports, settings, auth), src/services (data access interfaces), src/i18n, src/lib, src/styles, supabase/ (migrations, functions, seed).

Rules: files under about 250 lines; no giant components; no any; all user-facing text through i18n keys; no secrets in client code; accessibility (labels, focus, contrast); performance budget (fast on low-end Android).

## A9. Working rules

1.  Do one phase at a time and stop. 2. Keep the prototype's look and behavior unless told otherwise. 3. Ask instead of guessing. 4. Commit with the phase name. 5. End every reply with: Done / Not done / Questions / How to test. 6. Never remove a working feature to add a new one.

Reply now with only: Ready.

# PHASE 1 - UI ONLY (mock data)

## Goal

Build the ENTIRE user interface with realistic mock data, no backend. Every screen below must exist, be responsive (360px phone to 1440px desktop) and behave like the prototype. All data comes from src/services functions that return Promises of typed mock data, so Phase 2 can swap them for Supabase without touching the UI.

Also build in this phase every screen described in ADDENDA 1 to 4: Report cards (class compile checklist, Generate, student list, full card view, edit overlay, observations, download buttons), Report card design (five designs, customization, live preview), student registration with automatic parent linking, Discipline Master absences with Justify and Late arrivals, Account overlay with Log out, welcome card and the activation screens. The reference kit shows each of them.

## Out of scope now

Real auth, database, uploads (use object URLs), payments, real PDF/Excel files (print preview screens only), WhatsApp. A dev-only role switcher (env VITE_DEMO=true) lets me log in as any role.

## 1.1 Foundation

- Scaffold Vite + React + TypeScript + Tailwind + Router + i18n (en, fr) + react-icons (Lucide).

- Design tokens as CSS variables and a ThemeProvider that applies a palette (Emerald, Navy, Burgundy, Indigo, custom) at runtime from school settings.

- Folder structure from A8. Typed domain models for every entity in A6 (School, Section, Class, Subject, Period, Student, Parent, Staff, Role, Permission, MarkRow, MarkSheet, Lesson, AttendanceSession, AttendanceRecord, Absence, RateCard, PayrollLine, FeeStructure, Installment, Payment, DisciplineRemark).

## 1.2 Component library (build first, reuse everywhere)

Button (primary, ghost, danger), Card, Badge (tinted), KpiCard (deep gradient variant), Chip, FilterChip (label + value, opens OptionOverlay), Overlay (centered, blur, X, outside-click, wide variant for print preview), OptionPicker (replaces select), Field, TextInput, BulletTextarea (auto bullets), SectionNotes (subtitle + notes blocks), DateInput, PinInput (4 or 6 digits), FileUpload (photo/logo, max 1 MB, preview, optional), SearchBox with autocomplete, ListRow, DataTable, ProgressBar, SegmentedTabs, Stepper, EmptyState, SaveIndicator, MarkBox (value + '/20', grade tint, ABS state), AttendanceBox (P and A), PaperPreview (A4/A5 landscape, header, table, footer), ChartCard (Recharts wrapper), WelcomeCard, Drawer, AccountOverlay.

## 1.3 Shells and navigation

- AppShell: desktop sidebar (collapsible) + top bar; mobile bottom tabs (4) + drawer. Menus come from one config file per role (see 1.4). Hide what a role cannot access.

- Welcome card after login (auto-closes after about 3 seconds): name, 'Role - ABBR', ID.

- Landing page: school hero + four cards: Teachers, School administration, Parents and fees, Sponsors. School administration leads to a section picker (Secondary first, then Primary, then Nursery), then login.

- Login: phone + PIN. Activation flow (4 steps): phone -> WhatsApp code screen (show a WhatsApp-style bubble preview with the 4-digit code in bold) -> create PIN (4 digits for teachers and parents, 6 for admin and sponsors, block easy PINs, repeat PIN) -> success. 'First time or forgot your PIN? Activate' link on logink. NO parent sign-up form (obsolete in the prototype).

## 1.4 Screens per role

### Teacher (mobile first)

- Home: avatar, name, phone, qualification, subject badges; deep gradient 'Pending payment' card (base + extra periods x rate, status Awaiting approval); KPIs (periods taught this month / assigned, classes); cards leading to Marks, Attendance, Lessons, Statistics.

- Marks: profile card; sticky filter chips (Academic year, Term 1-3, Evaluation limited to that term's two, Subject, Class); collapsible sticky search with autocomplete; class result card (pass rate, fail rate, class average, sat the exam n/N, bar, counts, hint about A button); band legend; table N, Student (alphabetical), CA 20%, Exam 80% as MarkBoxes with auto-save indicator; A button for absent; 'Send to Vice Principal' panel (shows Sent date, 'Send again').

- Attendance: chips Subject, Class, Period (P1-P9 with times); date picker (weekends blocked with message); summary (present, absent, not marked, attendance %); 'All present'; student rows with P and A boxes; auto-save with marked time.

- Lessons: assigned-periods card grouped by subject (abbreviation badge + done/allocated P) with class mini-cards and progress bars, 'Set by the administration - 1P = 45 min'; Log a lesson form (subject, class overlays, date, title, module, BulletTextarea objectives, SectionNotes covered, period chips 1P-6P, 'Save lesson'); recent lessons with status badge Saved/Sent.

- Statistics (read-only): KPIs, 'Send to administration' panel, class results list, lesson record with Edit (overlay: locked fields shown with lock icon; objectives and notes editable) and Delete (only if not sent, confirm overlay).

- My pay: base, extra periods x rate, estimated total, status.

### Principal

- Overview: KPI cards (students, fees collected, teachers, periods awaiting approval) + Recharts: revenue by section (stacked bar collected vs expected), monthly collections (area), fee collection rate (donut), pass rate by class (bar), absences by month (bar).

- Staff: list (photo or initials, ID, role, level, file complete/missing) + 3-step 'Add staff' page: 1 Personal (optional photo under 1 MB with no label text, name required, phone, date of birth, ID number), 2 Role (level of education overlay: DIPES I, DIPES II, Bachelor's, Master's, Doctorate, Other; degree; field; employment Permanent / Part-time / Administration; multi-select roles; subjects as abbreviations when Teacher), 3 Documents (ID card, birth certificate, diploma, CV upload tiles; summary; note that a temporary activation is sent) -> 'Create staff'. Staff profile page with Reset PIN, Activated on date, assignments (subject, class, monthly periods).

- Students: search + Register button + registration form exactly as in A6 (class overlay, live parent hint) + confirmation card (new ID, linked to existing parent or new parent created) + Parent accounts list (status Active / Invitation pending).

- Pay rates: rate cards list + 'New card' overlay (name, type Permanent/Part-time, base, per-period rate); teachers list with assigned card, optional override, effective-from date overlay; note about history and who can see rates.

- Teacher periods: per teacher done / allocated with bar, status Verify/Approved; submissions list (teacher name + qualification, lessons, periods, date) expandable to show module, objectives (bulleted), covered; PDF button.

- Mark sheets: sheets forwarded by the VP, opened exactly as the VP sent them.

- Fees and Payroll screens: see 1.5.

- Roles and access: permission matrix (modules x roles, view/create/edit/approve), create custom role, assign roles to staff.

- School settings: identity (logo upload, name, motto, abbreviation locked), colors, official header (French/English text areas with live A4 header preview), marks rules (pass mark, exam minimum overlay, band cut-offs and labels in both languages), timetable editor (periods and breaks), academic years/terms/evaluations, ID formats, backdating window, extra-period rule.

### Vice Principal

Overview; Students (register); Teacher periods; Marks and stats: list of received sheets (subject badge, class, evaluation, teacher, date, pass rate, status) -> detail with stat cards, exam attendance line, table N, Student, CA, Exam, Average (AVERAGE ONLY HERE), 'Print preview', 'Send to Principal'; Reports.

### Discipline Master (and Assistant)

Overview; Teacher periods (verify); Absences: month overlay, KPIs (absent periods, students absent, classes affected, time missed), per-student totals (expandable list with date, period + time, subject, teacher, marked time), by-day list, print preview; Discipline remarks: log a remark (student search, date, type, severity, description) + list. No finance anywhere.

### Secretary

Overview (documents to complete); Students (register); Staff files; Reports.

### Accountant

Overview KPIs; Fees: ledger table (student, class, parent, total, paid, balance, last payment), filters by section/class/status as overlays, student fee detail with installments and payments list, 'Record payment' overlay (cash or bank, amount, reference); Payroll: month overlay, table teacher / type / verified periods / base / extra / total / status, approve and mark paid; Reports.

### Sponsor and Treasury President

Read-only Overview and Revenue: per section (secondary, primary, nursery): enrollment, teachers, expected vs collected, collection rate, monthly trend, payment methods mix (Recharts). Treasury President also has Approve payroll.

### Parent

Fees: family summary (total, paid, balance, progress) + one card per child with progress and 'Pay an installment'. Children: one card per child (photo/initials, name, class, ID, balance) -> child profile: header (name, class, ID, class teacher), fees (total/paid/balance, installment list with Paid / Overdue / Upcoming), December attendance, latest published results as grade-tinted boxes, rank. History: all payments by child. Pay overlay: amount chips (25,000 / 50,000 / full balance), method (MTN MoMo, Orange Money), confirm.

### Platform Owner (separate route /platform)

Schools list; Create school form (name, abbreviation with live uniqueness hint, section types, Principal name + phone, sponsors list with phones, plan); shows one-time setup codes; reset a Principal's PIN.

## 1.5 Reports hub (all roles that print)

Reports page lists printable sheets with filters as overlays: mark sheet, class result summary, monthly absence sheet, teacher periods sheet, payroll sheet, fee ledger. Each opens PaperPreview (A4 / A5 landscape switch) with the official italic bilingual header from settings, logo + motto, exam attendance line (mark sheets), bordered table, footer, signature line, and buttons Print / PDF and Excel (placeholders in Phase 1).

## 1.6 Mock data

Realistic Cameroonian names, one school (Savannah Bilingual College, SBC, Ngaoundere, Adamawa), 7 classes, 14 to 40 students per class, 12 teachers, subjects with abbreviations (CSC, BIO, MAT, PHY, CHE, ENG, FRE, HIS, GEO, ICT), 6 evaluations, attendance, lessons, rate cards, fee structures and payments. Put it in src/services/mock and expose it only through service functions.

## 1.7 Known differences from the prototype

The parent sign-up form in the prototype is OBSOLETE. The 'Sign in as (demo)' picker is dev-only. Palette dots in the top bar are replaced by the settings page. Print and download buttons are placeholders. Motto 'Your school motto' and the [REGION] style placeholders are sample text.

## 1.8 Acceptance checklist

- Every screen above exists, works on 360px and 1440px, and matches the prototype look.

- No native select anywhere; all overlays centered with blur and X.

- Marks sheet: no average column; boxes tinted by band with '/20'; A button; search autocomplete; auto-save indicator; class result card.

- Lessons locks and bullet behavior work. Statistics is read-only with edit/delete rules.

- Attendance P/A boxes behave and weekend dates are blocked.

- Role menus differ per role; Log out works on desktop and mobile.

- All text through i18n with English and French strings.

- TypeScript strict, no console errors, files small and reusable.

When finished, reply with Done / Not done / Questions / How to test, and commit as 'Phase 1: UI with mock data'.

# PHASE 2 - BACKEND FOUNDATION (Supabase)

Paste PART A first if this is a new session. Phase 1 must be approved.

## Goal

Create the database, security and authentication foundation. No new screens. At the end, the Phase 1 UI can be connected table by table in Phases 3 to 6.

## 2.1 Project setup

- Supabase project with migrations in supabase/migrations (one file per concern), seed script supabase/seed.sql, Edge Functions in supabase/functions, typed client generated from the schema (supabase gen types).

- Environment variables in .env (never committed): SUPABASE_URL, SUPABASE_ANON_KEY (client), SERVICE_ROLE_KEY, PIN_PEPPER, WHATSAPP_TOKEN, WHATSAPP_PHONE_ID, PAYMENT_WEBHOOK_SECRET (server only).

- Replace src/services mock functions with Supabase implementations behind the SAME interfaces, one module at a time, starting here with auth and settings only.

## 2.2 Schema (all tables have id uuid primary key, school_id uuid not null where tenant-owned, created_at, updated_at)

**Platform and structure**

- schools: name, abbreviation (unique, 2-6 letters, immutable), motto, logo_path, palette jsonb, header_fr text, header_en text, timezone default Africa/Douala, status, settings jsonb.

- sections: school_id, type enum (nursery, primary, secondary), name, ministry_fr, ministry_en.

- academic_years: label (2026/2027), starts_on, ends_on, is_current. terms: academic_year_id, number 1-3. evaluations: term_id, number 1-6, status (open, closed).

- classes: section_id, name, abbreviation, level, cycle (first, second), sort_order. subjects: school_id, name, abbreviation (unique per school), coefficient numeric default 1 (open decision, keep unused for now).

- periods: school_id, number, label, starts_at time, ends_at time, is_break.

- grading_rules: school_id, pass_mark default 10, exam_minimum nullable default 9, bands jsonb (cut-offs, label_en, label_fr, color tokens).

**People and access**

- profiles: id = auth.users id, school_id, kind enum (staff, parent, sponsor, platform), full_name, phone_e164 (unique), date_of_birth, photo_path, display_id (unique per school), status enum (invited, active, locked, disabled), activated_at.

- staff_details: profile_id, id_number, education_level, degree, field_of_competence, employment_type enum (permanent, part_time, administration), start_date, document paths (private bucket).

- permissions (catalog of keys such as marks.view, marks.write, sheets.review, attendance.write, absences.view, payroll.approve, rates.view, students.register, staff.manage, settings.manage), roles: school_id, key, name, is_system, role_permissions: role_id, permission_key, can_view, can_create, can_edit, can_approve. staff_roles: profile_id, role_id (many per person).

- teaching_assignments: teacher_id, class_id, subject_id, academic_year_id, monthly_periods int.

- activation_codes: profile_id, code_hash, expires_at, used_at, created_by. otp_requests: phone_e164, code_hash, attempts, expires_at, channel.

**Students and parents**

- students: section_id, class_id, display_id, full_name, date_of_birth, previous_school, previous_average numeric(4,2), registered_on, registered_by (profile), status.

- parents: profile_id, address_locality. student_parents: student_id, parent_id, relation, is_primary (unique pair). Parent matching is by normalized phone_e164.

**Marks**

- marks: student_id, class_id, subject_id, evaluation_id, ca numeric(4,2) check 0 to 20, exam numeric(4,2) check 0 to 20, exam_absent boolean, entered_by. Unique (student_id, subject_id, evaluation_id).

- mark_sheets: class_id, subject_id, evaluation_id, teacher_id, status (draft, sent, forwarded, published). mark_sheet_versions: sheet_id, version, snapshot jsonb, sent_at, forwarded_at.

- A SQL view or function computes average = ca*0.2 + exam*0.8, pass/fail using the school's grading_rules, and class stats. Average is exposed ONLY to roles with sheets.review.

**Attendance and discipline**

- attendance_sessions: class_id, subject_id, teacher_id, session_date, period_id, marked_at. Unique (class_id, session_date, period_id). Check: Monday to Friday only. attendance_records: session_id, student_id, status (present, absent), marked_at.

- View absences_monthly: per student per month, absent periods, minutes (periods x 45), plus detail rows (date, period times, subject, teacher, marked_at).

- discipline_remarks: student_id, reporter_id, remark_date, type, severity, description, status.

**Lessons**

- lessons: teacher_id, class_id, subject_id, lesson_date, periods_taught int check 1 to 6, title, module, objectives text, covered jsonb (array of {subtitle, notes}), status (saved, sent), sent_at, edited_at.

- A BEFORE UPDATE trigger forbids changing teacher_id, class_id, subject_id, lesson_date, periods_taught and title after insert. Only objectives and covered may change (set edited_at). A BEFORE DELETE trigger blocks deleting sent lessons.

- lesson_submissions: teacher_id, period month, lesson ids, sent_at, recipients.

**Pay**

- rate_cards: school_id, name, type (permanent, part_time), base_salary, period_rate. teacher_rates (append-only history): teacher_id, rate_card_id, base_override, rate_override, effective_from.

- payroll_runs: month, status (draft, verified, approved, paid). payroll_lines: run_id, teacher_id, verified_periods, base, extra_periods, extra_amount, total, status. lesson_verifications: lesson_id, verified_by, verified_at, status.

**Fees**

- fee_structures: section_id, cycle, academic_year_id, total, plan jsonb (installments with percent and due date). student_fee_accounts: student_id, structure_id, adjustments. installments (derived or stored). payments (append-only ledger): student_id, payer_parent_id, amount, method enum (mtn_momo, orange_money, cash, bank), provider_ref, status (pending, succeeded, failed), recorded_by, receipt_no. View balances.

**System**

- audit_log: actor_id, action, table, row_id, before jsonb, after jsonb, at. notifications: profile_id, kind, payload, read_at. Counters for display_id generation (per school and type) using a safe, gap-tolerant function.

## 2.3 Row Level Security (write this BEFORE any screen uses the table)

- Enable RLS on every table. Helper SQL functions: current_school_id(), has_permission(key, action), is_teacher_of(class_id, subject_id), is_parent_of(student_id).

- Baseline: a row is visible only when row.school_id = current_school_id().

- Teachers: marks, attendance and lessons only for classes and subjects in their teaching_assignments; they never read other teachers' rows; no access to rate tables except their own estimate.

- Parents: only students linked through student_parents; only published results; only their own payments.

- Pay tables (rate_cards, teacher_rates, payroll): Principal, Accountant, Treasury President, sponsors (read); each teacher reads only their own line.

- Discipline Master: absences and discipline, no finance. Accountant: finance, no marks. Secretary: students, staff files. VP: sheets, lessons, periods.

- Storage buckets: logos (public read), photos and staff documents (private, signed URLs, only staff.manage and the owner).

- Write tests proving cross-school access fails and each role sees only its data.

## 2.4 Authentication (no SMS)

Edge Functions (all rate-limited, all audited):

- activate-start(phone): finds an invited profile by phone_e164, sends a 4-digit code through a WhatsApp provider adapter (interface WhatsAppProvider.sendCode(phone, code, schoolName)), stores only a hash, expiry 10 minutes, max 5 attempts.

- activate-verify(phone, code) then set-pin(pin): checks length by role (4 or 6), blocks easy PINs, creates the Supabase Auth user with password = PIN + PIN_PEPPER, marks the profile active.

- activation-code fallback: Principal or platform owner generates a one-time code; same verify path.

- login(phone, pin): derives the credential, applies lockout (5 tries, 15 minutes), returns a session. Sessions persist on the device.

- reset-pin: via WhatsApp code or Principal action (invalidates the old PIN).

- Never store PINs in plain text or with plain SHA-256. Never log codes.

## 2.5 Seed and acceptance

- Seed one school (SBC), principal, one user per role, 3 classes, 2 subjects, periods table, grading rules, one fee structure.

- Acceptance: migrations run clean; RLS tests pass; a new user can activate and log in end to end; display IDs are generated correctly; Phase 1 UI login and welcome card now use real auth. Commit 'Phase 2: Supabase foundation'.

# PHASE 3 - ADMINISTRATION WIRING

Connect the administration screens from Phase 1 to Supabase. Keep the UI unchanged.

## 3.1 School settings

Logo upload (max 1 MB, client-side resize, stored in the logos bucket), motto, name, abbreviation locked, palette, official header lines (French and English), grading rules (pass mark, exam minimum, bands), timetable periods, academic years/terms/evaluations, backdating window, extra-period rule. Theme and header apply instantly across the app and printed sheets. Changes auto-save and are audited.

## 3.2 Staff and roles

- Create staff (3-step form): validates and uploads the optional photo (max 1 MB) and documents to private storage, creates the profile (status invited) with a generated display_id (ABBR-ST-0001), assigns roles, subjects and class assignments with monthly periods.

- Staff list with search and filters (role, status, documents complete), staff profile, Reset PIN, disable account.

- Roles and access page edits the permission matrix; custom roles; a person with several roles gets a role switcher. Menus and routes are built from permissions, and RLS enforces them in the database.

- Principal sees 'Activated on' per staff and can revoke.

## 3.3 Classes, subjects, assignments, timetable

CRUD for classes, subjects (abbreviations), teaching assignments (teacher, class, subject, monthly periods), periods and breaks. Teachers see their assignments read-only.

## 3.4 Students and parents

- Registration form (Principal, VP, Secretary): validate, normalize phone to +237 E.164, run the parent match inside ONE database transaction (RPC function): find or create the parent profile (status invited), create the student with display_id (ABBR-YY-0001), create the link, create the fee account from the class cycle, write registered_by and registered_on, write the audit entry. Return whether the parent was existing or new.

- The live hint under the phone field queries a lightweight RPC (existing parent name and child count) with proper permission checks; never expose other families' details beyond name and child count to registrars.

- Students list with search, filters, class change, deactivate/transfer. Parent accounts list with status.

- New parent profiles get the WhatsApp activation path from Phase 2.

## 3.5 Pay rates

Rate cards CRUD, assignment to teachers with optional override and effective-from date, append-only history. Only Principal, Accountant, sponsors can read.

## 3.6 Platform owner area

Route /platform (platform role only): create a school (abbreviation uniqueness check), create the Principal profile and sponsors, generate one-time setup codes, reset a Principal's PIN, list schools and status.

## Acceptance

Every administration screen reads and writes real data; RLS blocks forbidden access (test with each role); registering a student linked to an existing phone adds the child to that parent's account; a new phone creates an invited parent. Commit 'Phase 3: administration wiring'.

# PHASE 4 - TEACHER WIRING

Connect the teacher screens (mobile first). Auto-save and offline are essential here.

## 4.1 Marks

- Load the class roster (alphabetical) for subject + class + evaluation. Each CA/Exam box saves on blur or after a short pause: debounced upsert into marks with optimistic UI and the 'Saving... / All changes saved' indicator. Validate 0 to 20 in the UI and with database checks.

- Offline: write to a Dexie queue first, sync when online, retry with backoff, show 'Waiting for network' state. Conflict rule: last write wins, compare updated_at, never lose a local edit silently.

- Absent flag (A button) sets exam_absent and clears the exam mark. Grade tints computed from grading_rules bands.

- Class result card computed from real data (pass rate, fail rate, class average, sat the exam).

- 'Send to Vice Principal' creates a mark_sheet_version snapshot (frozen) and notifies the VP in real time. 'Send again' creates a new version.

## 4.2 Attendance

- Teacher picks subject, class, date and period (default: current period by Africa/Douala time). Weekends blocked in UI and by constraint; backdating limited by the school window; every change audited.

- Each P/A tap upserts attendance_records and sets marked_at; unmarked students are not stored. 'All present' fills unmarked students. Offline queue as above.

- Notify the Discipline Master dashboard in real time (Supabase Realtime) when absences are saved.

## 4.3 Lessons and statistics

- Log a lesson with all fields; objectives textarea auto-bullets; covered notes as subtitle blocks; 'Save lesson'. The database trigger from Phase 2 enforces the locks. Edit and delete rules as specified. Assigned periods card reads teaching_assignments and sums periods taught per class per month.

- Statistics is read-only, shows all lessons, class results, and 'Send to administration' which creates a lesson_submission (name and qualification attached) visible to VP and Principal.

## 4.4 Home and pay

Home shows the real pending payment estimate from the teacher's rate and verified/logged periods; My pay shows the breakdown. Teachers cannot see other teachers' data.

## Acceptance

A teacher can fill a full class sheet on a phone in airplane mode and everything syncs when the connection returns; the VP sees the sent snapshot; lesson locks cannot be bypassed even by direct API calls; attendance reaches the Discipline Master. Commit 'Phase 4: teacher wiring'.

# PHASE 5 - REPORTS, DASHBOARDS AND PRINTING

## 5.1 Vice Principal and Principal

- Received mark sheets list and detail using the frozen snapshot plus computed average, result, class stats and the exam attendance line. 'Send to Principal' forwards unchanged. Principal sees only forwarded sheets.

- Publishing results to parents: separate action with a confirmation overlay. OPEN DECISION: who publishes (Principal or VP) and whether per evaluation or per term. Ask me before implementing.

## 5.2 Discipline Master

Absences screens on absences_monthly: month overlay, KPIs, per student totals with expandable details, by-day list, printable monthly sheet. Discipline remarks CRUD.

## 5.3 Teacher periods and payroll

Teacher periods screen with verification (DM or VP verify lessons, flag problems). Payroll run per month: compute per teacher (permanent: base + extra periods x rate; part-time: periods x rate) using the rate valid on each lesson date; statuses draft -> verified -> approved (Principal) -> paid (Accountant/Treasury President). Lock approved months. Export a payroll file for the bank (AFG Bank format to be confirmed; build it as a pluggable exporter).

## 5.4 Dashboards with Recharts

Principal and sponsors: revenue by section, monthly collections, collection rate, enrollment per class, pass rate by class and evaluation, absences by month, teacher periods vs allocation. Data from SQL views, cached with TanStack Query, realtime refresh on key events. Charts use theme tokens, are responsive, have tooltips and accessible labels.

## 5.5 Printing and exports

- PaperPreview becomes the real print layout: @page size A4 landscape (A5 landscape option), black borders, school header from settings (italic bilingual official header, logo, motto), title, exam attendance line, table, footer, signature line. Print / PDF uses the browser print dialog on computers. Excel export with ExcelJS using the same columns.

- Reports hub generates: mark sheet, class result summary, monthly absence sheet, teacher periods sheet, payroll sheet, fee ledger. Handle long tables with repeated headers and page breaks.

## Acceptance

Sheets print cleanly on A4 and A5 landscape with correct headers; numbers match the database; dashboards match SQL totals. Commit 'Phase 5: reports and dashboards'.

# PHASE 6 - PARENTS, FEES AND PAYMENTS

## 6.1 Parent portal wiring

Parents see only their linked children: profile, fee account with installments (Paid, Overdue, Upcoming computed from the ledger), December attendance, published results, history. Pay overlay: amount chips, method, confirm.

## 6.2 Payments

- Provider adapter interface PaymentProvider { createCharge(), verifyWebhook(), getStatus() } with implementations for the aggregator the school uses (Futura Pay first; MTN MoMo and Orange Money through it) behind feature flags.

- Flow: parent confirms -> Edge Function creates a pending payment and charge -> provider notifies a webhook -> verify the signature and idempotency key -> mark succeeded -> update the ledger -> generate receipt number -> notify the parent. The client NEVER marks a payment as paid.

- Cash and bank payments are recorded by the Accountant (or Secretary if permitted) with reference and optional proof. Everything append-only with audit.

- Receipts: PDF with the school header, student, amount, method, reference, balance after payment.

## 6.3 Accountant and sponsors

Fees ledger with filters, student fee detail, reconciliation of pending payments, daily collections, revenue per section for sponsors (read-only), collection rate, overdue list.

## 6.4 Reminders

WhatsApp templates sent by a scheduled Edge Function: installment due soon, overdue, payment received, absence alert, results published. Parents can set language (English or French). Respect opt-out and rate limits.

## Acceptance

A sandbox payment end to end updates balances correctly; duplicate webhooks do nothing; parents never see other families; sponsors see correct totals. Commit 'Phase 6: parents and payments'.

# PHASE 7 - OFFLINE, PWA AND ANDROID (PLAY STORE)

## 7.1 PWA

vite-plugin-pwa with manifest (name, icons 192/512 and maskable, theme color from the school primary, display standalone), service worker with app-shell caching, runtime caching rules (network first for data, cache first for assets), update prompt, install prompt for Android and desktop. Offline screen for pages that need network.

## 7.2 Offline hardening

Dexie stores for marks, attendance and lessons drafts, a visible sync status (online, offline, syncing, last synced), background retry, conflict handling, and tests that simulate offline for 24 hours.

## 7.3 Capacitor Android

Add Capacitor, configure the Android project (app id, name, icons, splash), status bar and safe areas, back-button behavior, file picker for photos and logos, optional biometric unlock for returning users. Build a signed Android App Bundle (AAB).

## 7.4 Play Store checklist

Developer account, app signing, store listing (English and French), screenshots from the real app, privacy policy and data-safety form (children's data, phone numbers, photos), content rating, target API level currently required by Google, closed testing track first with 5 to 10 real teachers, then production. Provide the exact steps and every file needed.

## 7.5 Performance and monitoring

Bundle budget, code splitting by role, image compression, Lighthouse PWA audit, error monitoring (Sentry), minimal privacy-friendly analytics, backups and a restore test for the database.

## Acceptance

Installs from the browser and from an AAB on a low-end Android phone; works offline for marks and attendance; passes Lighthouse PWA; ready for closed testing. Commit 'Phase 7: PWA and Android'.

# PHASE 8 - LATER (do not start yet)

- AI lesson preparation inside the app, strictly following the Cameroon competency-based approach (CBA), in English and French, generated by a server-side AI call (never from the client), editable by the teacher, saved into the lesson record.

- Primary and nursery sections: same platform, their own classes, fee structures, ministries (header text), roles (Headmaster/Headmistress), and sponsor roll-ups.

- Report cards, announcements, timetable, two guardians per child, bank integration for payroll.

# OPEN DECISIONS (Gemini must ask before implementing these)

1. Exact definition of 'extra periods' for permanent teachers (beyond assigned monthly periods?). Build it as a school setting.
2. RESOLVED by the school's real report card: coefficients, groups, term average, ranks and the grade scale (see Addendum 1). Only confirm the remark wording for grade E (assumed 10 to 11.99).
3. Official CBA wording for the four mark-box bands (English and French); placeholders until the school confirms.
4. Who publishes results to parents, and per evaluation or per term.
5. Whether sponsors must approve changes to pay rates.
6. AFG Bank payroll file format and the Futura Pay API details.
7. Exact official header wording for primary and nursery sections (the secondary header is in Addendum 1).
8. How an exam absence counts on the report card: zero, or excluded from the average.
9. The annual report card (three terms): no sample yet. Do not build it.
10. Scheduled hours per term used for the assiduity percentage (about 672 on the sample card): make it a school setting.

# ADDENDUM 1 - REPORT CARDS AND CORRECTIONS

Paste this together with PART A. It comes from the school’s real term report card and OVERRIDES Part A wherever they conflict. It also adds the Report Cards screens to Phase 1 and a new Phase 5B.

## Corrections to Part A

1.  Official header: the ENGLISH block goes on the LEFT and the FRENCH block on the RIGHT. Logo in the center with the motto (green, bold) and the academic year under it. Text is upright (not italic), small serif font, centered, groups separated by a line of *****. This replaces the italic, French-left header described in A6. It applies to every printed sheet. All lines are editable in school settings.

    - English lines: REPUBLIC OF CAMEROON / Peace-Work-Fatherland / ***** / ADAMAWA REGION / ***** / DELEGATION OF SECONDARY EDUCATION / ***** / DIVISIONAL DELEGATION OF VINA / ***** / school name / P.O. BOX / Email / MATRICULE (school registration code).

    - French lines: REPUBLIQUE DU CAMEROUN / Paix-Travail-Patrie / ***** / REGION DE L’ADAMAOUA / ***** / DELEGATION DES ENSEIGNEMENTS SECONDAIRES / ***** / DELEGATION DEPARTEMENTALE DE LA VINA / ***** / school name / B.P. / Email / MATRICULE (use proper accents in the real text).

2.  Student record gains: place of birth, government matricule (optional, the exam registration number), school matricule (the display ID). The registration form gets these fields.

3.  Each class has a class master or mistress (a staff member with the role Class Master). Class masters see and review only their own class.

4.  Absences on report cards are shown in HOURS (periods x 0.75), split into justified and unjustified. The Discipline Master can mark an absence as justified (with reason). Lateness is also tracked: late arrivals with minutes. Assiduity % = (scheduled hours - absent hours) / scheduled hours.

5.  Footer of generated documents: ‘Generated by \<platform name>’ with the platform’s own contact line. Never copy another vendor’s branding.

6.  Open decisions 2 (coefficients and averages) and 3 (grade wording) are RESOLVED by the rules below, except the points marked ‘confirm’.

## Report card calculation (verified against the real card: 529.50 / 37 = 14.31)

- Evaluation mark = CA x 0.2 + Exam x 0.8 (out of 20).

- Subject term average = mean of the term’s two evaluations (EVA 1 50%, EVA 2 50%; weights configurable).

- Points = subject average x coefficient. Coefficients are set per subject per class (Principal edits them).

- Groups (departments): Languages, Sciences and Technology, Social Sciences, Personal Development (editable). Group total = sum of points, group coefficient = sum of coefficients, group average = total / coefficient.

- Overall term average = total points / total coefficients.

- Subject rank = rank in the student’s class by subject average. Position = rank of the overall average among ALL students of the level (combined classes, for example Form 4 Arts + Form 4 Science, ‘10 / 43’). Highest, class average and lowest are computed for the student’s own class. Enrolment = class size.

- Grade scale observed on the card (confirm with the school): A 18-20 Excellent, B 16-17.99 Very good, C 14-15.99 Good, D 12-13.99 Satisfactory, E 10-11.99 (remark to confirm), F below 10 Below avg. Subject averages below 10 are printed in red. The overall remark (for example Good) comes from the overall average. The scale and wording are editable per school, English and French.

- Evaluation summary: EVA 1 CA, EVA 1 EXAM, EVA 2 CA, EVA 2 EXAM are coefficient-weighted averages across subjects; Term = overall average.

- Terms 2 and 3 use the same structure with their own two evaluations (Evaluations 3-4 and 5-6). The annual report card (three terms) is an OPEN decision: ask before building it.

- Teacher name per subject is printed in the last column. It comes from the teaching assignment and can be edited by the administration before printing.

## Report card layout (A4 portrait, exact colors, one page)

Reproduce the Report cards screen of the prototype. Section order: header; title ‘TERM PROGRESS REPORT - Term N’; line ‘Combined rank: p / N \| Form 4 Arts + Form 4 Science’; STUDENT INFORMATION (name, class, school matricule, government matricule, class master, date and place of birth, enrolment); summary band (Average /20, Position, overall remark, Highest, Class average, Lowest); marks table with columns Subject \| EVA 1 50% (CA 20%, EXAM 80%) \| EVA 2 50% (CA 20%, EXAM 80%) \| Avg /20 \| Coeff. \| Points \| Grade \| Rank \| Remark \| Teacher, navy group rows showing Average, Coef., Total, and a TOTAL row; EVALUATION SUMMARY; ATTENDANCE (Absences, Justified, Unjustified, Assiduity, Late); CLASS MASTER’S OBSERVATION and PRINCIPAL’S OBSERVATION (typed text plus blank signature and date lines for ink signatures, space for the school stamp); QR code with ‘Verify report’; report number and date; footer.

Colors: section bands light blue #c6d9ea; group bars navy #3c4a8e with white text; table header #bdd1e5; alternating rows #eef3f8 and #e6edf5; failing averages red #c0112e. Print with exact colors (print-color-adjust: exact).

## Workflow

Generate cards per class and term -> the administration (Vice Principal, Discipline Master, Principal) reviews and can edit teacher names, class master, observations and remarks -> class masters review their class -> Approved -> Printed -> signed in ink by class masters, teachers and Principal. Statuses: Generated / Reviewed by administration / With class master / Approved / Printed. Print one card or the whole class; export class results to Excel. Any edit after Approved is audited.

## Verification

Each card carries a QR code with a signed verification link. The public page (no login) shows student name, class, term, average and report number to prove the card is genuine. Report number format: ABBR-RC-T1-26-0001.

## Where this goes

- PHASE 1 (UI): add Report cards for Principal, Vice Principal and Discipline Master: class list with status and review actions, student list with average and rank, the full card view with Previous/Next, an edit overlay for teachers and class master, observation fields, print placeholders. Class masters see only their class.

- NEW PHASE 5B (after Phase 5): real calculations and printing. Tables: subject_groups, class_subjects (class, subject, group, coefficient, teacher_id), grade_scale, report_cards (student, term, status, snapshot jsonb, report_no, class_master_observation, principal_observation), late_arrivals (student, date, minutes, recorded_by), justification columns on absences (justified, reason, justified_by). SQL functions or views compute averages, ranks and class statistics. Edge Function for the QR verification page. Bulk PDF print per class (A4 portrait) and Excel export.

- Acceptance for 5B: recomputing the sample card gives exactly 14.31; ranks and the combined position match a manual check; printing one class produces one A4 page per student with correct colors.

# ADDENDUM 2 - COMPILING REPORT CARDS FROM TEACHER SHEETS

Paste with Part A and Addendum 1. It refines the report card workflow.

## Compile pipeline

1.  Every mark sheet a teacher sends to the Vice Principal is a frozen, versioned snapshot per (class, subject, evaluation, teacher). These snapshots are the ONLY source of report card marks.

2.  The Report cards screen (VP, Discipline Master, Principal) opens a class and term and shows a completeness checklist: for each subject in the class, the teacher who sent it, the coefficient, and whether the sheets for the term’s two evaluations were received. A progress bar shows ‘N / total sheets’. Missing sheets are highlighted with a ‘Remind teacher’ action (WhatsApp reminder).

3.  ‘Generate report cards’ is enabled only when all sheets are received. Generating compiles, for each student and each subject, CA and Exam of EVA 1 and EVA 2 from the latest snapshots, copies the teacher name from the snapshot sender, the subject name and the coefficient from the class subject setup, then runs the calculations from Addendum 1.

4.  If a teacher sends a corrected sheet later, the VP presses ‘Recompile from latest sheets’. Cards already Approved or Printed show a warning and the recompile is audited.

5.  The combined position needs every class of the level to be generated; until then show the position among generated classes only, with a note.

## Data rules

- Teacher name on the card = the teacher who sent the sheet for that subject (editable by the administration before printing). Coefficient and group = class_subjects setup (editable by the Principal). Never ask teachers to type them.

- A student flagged absent from an exam has no exam mark. OPEN DECISION: how this counts in the report card (zero, or excluded). Ask before building.

- Sheets for a different class, term or subject are never mixed in. Students are matched by student id, not by name.

## Attendance block (as on the real card)

Shown in HOURS: Absences = absent periods x 0.75; Justified and Unjustified (the Discipline Master marks each absence as justified, with an optional reason); Assiduity % = (scheduled hours - absent hours) / scheduled hours (scheduled hours per term are a school setting, about 672 on the sample card); Late = number of late arrivals and total minutes (the Discipline Master logs late arrivals with date and minutes). All values come from the attendance and lateness records, never typed by hand. The Discipline Master screen shows monthly totals in periods and hours with a Justify toggle per absence, and a Late arrivals list with a ‘Log late’ action.

## Not built yet

The annual report card (three terms). The school has no sample yet: do not build it, and ask when it is provided.

# ADDENDUM 3 - REPORT CARD FIDELITY AND DOWNLOADS

Paste with Part A and Addenda 1 and 2. It overrides the layout notes in Addendum 1 where they differ.

## Exact reproduction

The report card must look exactly like the school’s original (same sections, fields, colors and proportions), minus ink signatures, the stamp and the other vendor’s footer. The reference is the Report cards screen of the prototype (function rxCard and its CSS in school-app-prototype.html). Copy its structure and measurements, do not redesign it.

- Page: A4 portrait, 794 x 1123 px at 96 dpi, 40 px side margins. Body font Verdana/DejaVu Sans style; header block in Times style.

- Header: three columns. English block left, French block right (upright text, ***** between groups), centered crest/logo, motto in green bold (#3f7f69) and ‘YYYY-YYYY ACADEMIC YEAR’ in olive bold (#6b5a30). School lines: name, P.O. BOX (bold value), email (underlined grey), MATRICULE (bold).

- Title ‘TERM PROGRESS REPORT - Term N’ (bold, #2c3a4e) and ‘Combined rank: p / N \| classes’.

- Student information band (#c6d9eb) with rows on #e9eff6: name (bold), class, school matricule + government matricule, class master, date and place of birth, enrolment.

- Summary band (#bfd4e8): Average in a white box with /20, Position p / N, remark in a grey pill, Highest, Class average, Lowest.

- Table: header #bcd2e6; columns Subject 180, CA/EXAM x4 35 each, Avg 36, Coeff 34, Points 40, Grade 34, Rank 32, Remark 72, Teacher 146 (px). Group bars #3b4a8a with white text: group name left, ‘Average / Coef. / Total’ right. Rows #e8f0f7 with white 1 px grid. Marks and averages below 10 in red (#c4222b). Average column bold. TOTAL row #dfe9f3 with total average, total coefficients, total points.

- Evaluation summary (EVA 1 CA, EVA 1 EXAM, EVA 2 CA, EVA 2 EXAM, Term) and Attendance (Absences, Justified, Unjustified, Assiduity, Late) in bands #c9dcec.

- Class master’s observation and Principal’s observation boxes with typed text and blank Signature/Date lines; QR code with ‘Verify report’; report number and date bottom-left; student matricule and page count bottom-right.

- All values are data-driven. Never hard-code names, coefficients or teachers.

## Generating and downloading

- Pressing ‘Generate report cards’ must act immediately. If sheets are missing, show which ones and offer to wait or (in demo only) simulate them. Never fail silently and never leave a disabled button with no explanation.

- After generation, show a confirmation banner and these actions: open a student card, download one card as PDF, download the whole class as one multi-page PDF (one A4 page per student).

- Production PDFs: render server-side (Edge Function with a headless renderer or a PDF library) so text stays vector and selectable, fonts are embedded and colors print exactly (print-color-adjust: exact). The prototype’s client-side image PDF is only a demo.

- Delivery: desktop browsers download the file; the Android app (Capacitor) saves to the device and offers Share/Print. Printing is done from the downloaded PDF.

- The same pattern (immediate generate, then download PDF) applies to mark sheets, absence sheets and payroll sheets.

# ADDENDUM 4 - REPORT CARD DESIGNS AND THE REFERENCE KIT

Paste with Part A and Addenda 1 to 3.

## Five selectable report card designs

The Vice Principal and the Principal choose the school’s report card design on the screen ‘Report card design’ (see the prototype). A design is DATA, not separate code: the same report card markup with a set of CSS variables and modifier classes on the .rx root. Do not build five separate components.

- Designs: 1 Classic (the school’s original), 2 Modern Emerald (rounded, soft green), 3 Print Saver (black and white, saves ink), 4 Departments (one color per department group), 5 Elegant Serif (serif type, navy and gold). New designs can be added later by the platform owner as new rows.

- Variables per design: title color, band colors, summary band, table header, row and zebra row colors, group bar color, total row color, observation box colors, motto and year colors, grid line color, row height, font family.

- Customization per school (saved automatically): accent color (6 swatches or the design default), row height (Compact 16 px, Normal, Relaxed 23 px), and show or hide: evaluation summary, attendance, observations, QR code, teacher column, remark column. When columns are hidden the subject column widens so the table still fills the page.

- The screen shows a gallery of the five designs (live thumbnails using a real student), a customization panel and a large live preview. Changes apply to all report cards of the school.

- Storage: tables report_card_templates (key, name, config jsonb, is_system) and school_report_settings (school_id, template_key, customization jsonb). When report cards are generated, store a snapshot of the template config on each report card so reprints stay identical even if the design changes later.

- Permissions: Principal and Vice Principal can change the design; the Discipline Master and class masters can only view.

- All five designs must print correctly on A4 portrait with exact colors, and the Print Saver design must contain no color fills darker than light grey except the group bars.

## The reference kit (attach with the prototype)

The file reference-kit.zip contains screenshots of every key screen on desktop (1280 px) and phone (390 px), the five report card designs as images, report-card-reference.html (the exact markup and CSS), design-tokens.json and the prototype.

- Treat the screenshots as the visual target. After building each screen, take your own screenshot at the same width and compare it with the target. Fix every visible difference (spacing, colors, fonts, radii, text) before you move on.

- Build screens in the order of the phases and never mix several screens in one step.

- If a screenshot and the written pack disagree, the written pack and its addenda win. Ask when unsure.

- Sample data in the screenshots is fictional and must not be shipped.
