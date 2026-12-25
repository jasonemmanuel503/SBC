-- Phase 8: School announcements and offline-capable Cameroon SMS delivery log
-- Enforces strict school-level and audience-scoped Row Level Security.

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 160),
  body text not null check (char_length(body) between 2 and 1600),
  audience text not null check (audience in ('all', 'staff', 'parents', 'class')),
  class_id uuid references public.classes(id) on delete set null,
  language text not null default 'en' check (language in ('en', 'fr', 'bilingual')),
  channels text[] not null default array['in_app']::text[],
  sms_provider text check (sms_provider in ('nexah', 'mboasms', 'africas_talking')),
  sms_status text not null default 'in_app_only'
    check (sms_status in ('sent', 'partial', 'queued_offline', 'in_app_only', 'failed')),
  sms_segments integer not null default 1 check (sms_segments >= 1),
  recipient_count integer not null default 0 check (recipient_count >= 0),
  author_id uuid references public.profiles(id) on delete set null,
  author_name text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_announcements_school_created
  on public.announcements(school_id, created_at desc);

create table if not exists public.announcement_deliveries (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null references public.announcements(id) on delete cascade,
  school_id uuid not null references public.schools(id) on delete cascade,
  recipient_profile_id uuid references public.profiles(id) on delete set null,
  recipient_phone_last4 text,
  channel text not null check (channel in ('in_app', 'sms')),
  provider text check (provider in ('nexah', 'mboasms', 'africas_talking')),
  delivery_status text not null default 'queued'
    check (delivery_status in ('queued', 'sent', 'failed', 'read')),
  error_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_announcement_deliveries_announcement
  on public.announcement_deliveries(announcement_id);

alter table public.announcements enable row level security;
alter table public.announcement_deliveries enable row level security;

-- Administration (Principal, VP, DM, ADM, Secretary) can create and view all school announcements.
drop policy if exists announcements_admin_all on public.announcements;
create policy announcements_admin_all on public.announcements
  for all
  using (
    school_id = public.current_school_id()
    and (
      public.has_role('principal')
      or public.has_role('vp')
      or public.has_role('dm')
      or public.has_role('adm')
      or public.has_role('secretary')
    )
  )
  with check (
    school_id = public.current_school_id()
    and (
      public.has_role('principal')
      or public.has_role('vp')
      or public.has_role('dm')
      or public.has_role('adm')
      or public.has_role('secretary')
    )
  );

-- Teachers see broadcasts addressed to all, staff, or their assigned class.
drop policy if exists announcements_teacher_read on public.announcements;
create policy announcements_teacher_read on public.announcements
  for select
  using (
    school_id = public.current_school_id()
    and public.has_role('teacher')
    and (
      audience in ('all', 'staff')
      or (
        audience = 'class'
        and exists (
          select 1 from public.teacher_assignments ta
          where ta.class_id = announcements.class_id
            and ta.teacher_id = auth.uid()
        )
      )
    )
  );

-- Parents see broadcasts addressed to all, parents, or any of their linked children's classes.
drop policy if exists announcements_parent_read on public.announcements;
create policy announcements_parent_read on public.announcements
  for select
  using (
    school_id = public.current_school_id()
    and public.has_role('parent')
    and (
      audience in ('all', 'parents')
      or (
        audience = 'class'
        and exists (
          select 1 from public.students st
          where st.class_id = announcements.class_id
            and st.parent_id = auth.uid()
        )
      )
    )
  );

-- Delivery logs are readable only by school administration.
drop policy if exists announcement_deliveries_admin_all on public.announcement_deliveries;
create policy announcement_deliveries_admin_all on public.announcement_deliveries
  for all
  using (
    school_id = public.current_school_id()
    and (
      public.has_role('principal')
      or public.has_role('vp')
      or public.has_role('dm')
      or public.has_role('adm')
      or public.has_role('secretary')
    )
  )
  with check (
    school_id = public.current_school_id()
    and (
      public.has_role('principal')
      or public.has_role('vp')
      or public.has_role('dm')
      or public.has_role('adm')
      or public.has_role('secretary')
    )
  );
