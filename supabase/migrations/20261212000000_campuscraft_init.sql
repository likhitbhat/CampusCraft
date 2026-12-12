-- CampusCraft Complete Supabase Schema, Triggers, RPCs, RLS, and Private Storage
-- Run via Supabase SQL Editor or `supabase db push`

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- 1. Profiles (extends auth.users; enforces role isolation)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  email text not null unique,
  role text not null default 'student' check (role in ('student', 'admin')),
  whatsapp_number text not null default '',
  college_name text not null default '',
  department text not null default '',
  semester text not null default '',
  university text not null default '',
  consent_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_email on public.profiles(email);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Prevent students from escalating their own role via REST UPDATE
create or replace function public.guard_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    if auth.uid() is not null and not public.is_admin() then
      raise exception 'Forbidden: only administrators or database service role may change account roles';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_role on public.profiles;
create trigger trg_guard_profile_role
  before update on public.profiles
  for each row execute function public.guard_profile_role_change();

-- Auto-create profile when user signs up via Email OR Continue with Google
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  resolved_name text;
begin
  resolved_name := coalesce(
    nullif(trim(meta->>'name'), ''),
    nullif(trim(meta->>'full_name'), ''),
    split_part(coalesce(new.email, 'Student'), '@', 1)
  );

  insert into public.profiles (
    id,
    name,
    email,
    role,
    whatsapp_number,
    college_name,
    department,
    semester,
    university,
    consent_accepted_at
  )
  values (
    new.id,
    resolved_name,
    lower(coalesce(new.email, '')),
    'student',
    coalesce(meta->>'whatsapp_number', ''),
    coalesce(meta->>'college_name', ''),
    coalesce(meta->>'department', ''),
    coalesce(meta->>'semester', ''),
    coalesce(meta->>'university', ''),
    case
      when (meta->>'consent_accepted_at') is not null then (meta->>'consent_accepted_at')::timestamptz
      else null
    end
  )
  on conflict (id) do update
    set name = case when public.profiles.name = '' then excluded.name else public.profiles.name end,
        email = excluded.email;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;

drop policy if exists "Students read own profile or admin reads all" on public.profiles;
create policy "Students read own profile or admin reads all"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

drop policy if exists "Students update own profile or admin updates all" on public.profiles;
create policy "Students update own profile or admin updates all"
  on public.profiles for update
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

-- ---------------------------------------------------------------------------
-- 2. Services Catalog (dynamic pricing edited by Admin)
-- ---------------------------------------------------------------------------
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null check (category in ('presentation', 'report', 'planning', 'diagram', 'package', 'development')),
  description text not null,
  starting_price integer not null default 0 check (starting_price >= 0),
  is_custom_price boolean not null default false,
  price_label text,
  delivery_days text not null default '2-3 days',
  features jsonb not null default '[]'::jsonb,
  is_package boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 10,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_services_active_sort on public.services(is_active, sort_order);

drop trigger if exists trg_services_updated_at on public.services;
create trigger trg_services_updated_at
  before update on public.services
  for each row execute function public.set_updated_at();

alter table public.services enable row level security;

drop policy if exists "Public reads active services or admin reads all" on public.services;
create policy "Public reads active services or admin reads all"
  on public.services for select
  using (is_active = true or public.is_admin());

drop policy if exists "Admin inserts services" on public.services;
create policy "Admin inserts services"
  on public.services for insert
  with check (public.is_admin());

drop policy if exists "Admin updates services" on public.services;
create policy "Admin updates services"
  on public.services for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admin deletes services" on public.services;
create policy "Admin deletes services"
  on public.services for delete
  using (public.is_admin());

-- Seed exact CampusCraft service pricing
insert into public.services (
  slug, name, category, description, starting_price, is_custom_price, price_label, delivery_days, features, is_package, is_active, sort_order
)
values
  (
    'project-ppt',
    'Project PPT',
    'presentation',
    'Clean, academic-ready presentation slides structured around your college template, problem statement, architecture, and results.',
    150,
    false,
    null,
    '2-3 days',
    '["12-18 structured slides", "College template alignment", "Architecture & workflow visuals", "Editable PPTX + PDF"]'::jsonb,
    false,
    true,
    1
  ),
  (
    'final-year-project-ppt',
    'Final-year project PPT',
    'presentation',
    'Comprehensive viva-ready final-year major project presentation covering literature survey, methodology, implementation, testing, and future scope.',
    150,
    false,
    null,
    '2-4 days',
    '["20-30 viva-ready slides", "Custom diagrams & results charts", "Speaker notes for defence", "College template formatting"]'::jsonb,
    false,
    true,
    2
  ),
  (
    'mini-project-report',
    'Mini-project report',
    'report',
    'Well-formatted mini-project report following university guidelines with abstract, chapters, screenshots, and references.',
    200,
    false,
    null,
    '3-4 days',
    '["25-40 pages formatted document", "Word/LaTeX template compliance", "Auto table of contents & figures", "Editable DOCX + Print-ready PDF"]'::jsonb,
    false,
    true,
    3
  ),
  (
    'major-project-report',
    'Major-project report',
    'report',
    'Complete final-year major project thesis/report crafted to strict university margins, citations, UML diagrams, and testing chapters.',
    400,
    false,
    null,
    '4-6 days',
    '["50-80+ pages complete chapters", "IEEE/APA bibliography formatting", "UML & architecture integration", "LaTeX or Word template support"]'::jsonb,
    false,
    true,
    4
  ),
  (
    'internship-report',
    'Internship report',
    'report',
    'Professional industrial training and internship report detailing company profile, weekly log, tasks performed, and learnings.',
    200,
    false,
    null,
    '2-4 days',
    '["Company & role overview", "Weekly/module activity breakdown", "College format compliance", "Certificate & appendix layout"]'::jsonb,
    false,
    true,
    5
  ),
  (
    'abstract-preparation',
    'Abstract preparation',
    'planning',
    'Concise, impactful technical abstract summarizing problem statement, methodology, tools, and expected outcomes for faculty approval.',
    50,
    false,
    null,
    '24 hours',
    '["250-400 words precision summary", "Keywords & problem framing", "Approval-ready formatting"]'::jsonb,
    false,
    true,
    6
  ),
  (
    'project-synopsis',
    'Project synopsis',
    'planning',
    'Structured project synopsis proposal including objectives, literature context, system architecture, hardware/software specs, and timeline.',
    50,
    false,
    null,
    '1-2 days',
    '["Objectives & scope definition", "System requirements & stack", "Proposed methodology & Gantt chart"]'::jsonb,
    false,
    true,
    7
  ),
  (
    'project-building',
    'Project Building',
    'development',
    'End-to-end software or hardware/ML college project implementation built to your requirements, with source code, setup guide, and demo walkthrough.',
    0,
    true,
    'Price based on project',
    'Based on scope',
    '["Custom full-stack / AI-ML / IoT build", "Clean commented source code", "Local setup & viva walkthrough", "Custom quotation after scope review"]'::jsonb,
    false,
    true,
    8
  )
on conflict (slug) do update
  set name = excluded.name,
      category = excluded.category,
      description = excluded.description,
      starting_price = excluded.starting_price,
      is_custom_price = excluded.is_custom_price,
      price_label = excluded.price_label,
      delivery_days = excluded.delivery_days,
      features = excluded.features,
      sort_order = excluded.sort_order;

-- ---------------------------------------------------------------------------
-- 3. Enquiry Counter & Enquiries
-- ---------------------------------------------------------------------------
create table if not exists public.enquiry_counters (
  counter_key text primary key,
  seq integer not null default 0
);

create or replace function public.next_enquiry_id()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  yr text := to_char(now(), 'YYYY');
  key_name text := 'enquiry_' || yr;
  next_seq integer;
begin
  insert into public.enquiry_counters (counter_key, seq)
  values (key_name, 1)
  on conflict (counter_key) do update
    set seq = public.enquiry_counters.seq + 1
  returning seq into next_seq;

  return 'CC-' || yr || '-' || lpad(next_seq::text, 3, '0');
end;
$$;

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  enquiry_id text not null unique,
  student_id uuid not null references public.profiles(id) on delete cascade,
  personal_info jsonb not null,
  project_info jsonb not null,
  selected_services jsonb not null,
  pricing jsonb not null,
  files jsonb not null default '[]'::jsonb,
  delivered_files jsonb not null default '[]'::jsonb,
  status text not null default 'Awaiting WhatsApp Confirmation' check (
    status in (
      'Draft',
      'Submitted',
      'Awaiting WhatsApp Confirmation',
      'Confirmed',
      'Under Review',
      'Contacted',
      'Work in Progress',
      'Completed',
      'Cancelled'
    )
  ),
  whatsapp jsonb not null default '{"confirmationSent": false, "deliveryMode": "not_sent", "linkOpenedCount": 0}'::jsonb,
  admin_notes text not null default '',
  admin_responses jsonb not null default '[]'::jsonb,
  contacted_at timestamptz,
  status_history jsonb not null default '[]'::jsonb,
  consent_accepted boolean not null default true,
  consent_accepted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_enquiries_student_created on public.enquiries(student_id, created_at desc);
create index if not exists idx_enquiries_status_created on public.enquiries(status, created_at desc);
create index if not exists idx_enquiries_enquiry_id on public.enquiries(enquiry_id);

drop trigger if exists trg_enquiries_updated_at on public.enquiries;
create trigger trg_enquiries_updated_at
  before update on public.enquiries
  for each row execute function public.set_updated_at();

alter table public.enquiries enable row level security;

drop policy if exists "Students read own enquiries or admin reads all" on public.enquiries;
create policy "Students read own enquiries or admin reads all"
  on public.enquiries for select
  using (auth.uid() = student_id or public.is_admin());

-- Direct mutations allowed only to admins; student inserts/updates happen via vetted SECURITY DEFINER RPCs
drop policy if exists "Admins insert enquiries" on public.enquiries;
create policy "Admins insert enquiries"
  on public.enquiries for insert
  with check (public.is_admin());

drop policy if exists "Admins update enquiries" on public.enquiries;
create policy "Admins update enquiries"
  on public.enquiries for update
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- 4. Server-side Student RPCs (enforces price integrity & WhatsApp state)
-- ---------------------------------------------------------------------------
create or replace function public.create_student_enquiry(
  p_personal_info jsonb,
  p_project_info jsonb,
  p_service_ids uuid[],
  p_save_as_draft boolean default false,
  p_consent_accepted boolean default true,
  p_enquiry_id text default null
)
returns public.enquiries
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_enquiry_id text;
  v_services jsonb;
  v_estimated_total integer;
  v_initial_status text;
  v_history jsonb;
  v_row public.enquiries;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if not p_consent_accepted then
    raise exception 'Privacy and consent confirmation is required';
  end if;

  if coalesce(array_length(p_service_ids, 1), 0) = 0 then
    raise exception 'Select at least one active service';
  end if;

  select
    coalesce(jsonb_agg(
      jsonb_build_object(
        'serviceId', s.id::text,
        'slug', s.slug,
        'name', s.name,
        'startingPrice', s.starting_price,
        'isCustomPrice', s.is_custom_price,
        'priceLabel', s.price_label
      )
      order by s.sort_order asc
    ), '[]'::jsonb),
    coalesce(sum(s.starting_price), 0)::integer
  into v_services, v_estimated_total
  from public.services s
  where s.id = any(p_service_ids)
    and s.is_active = true;

  if jsonb_array_length(v_services) = 0 then
    raise exception 'No valid active services selected';
  end if;

  v_enquiry_id := coalesce(nullif(trim(p_enquiry_id), ''), public.next_enquiry_id());
  v_initial_status := case when p_save_as_draft then 'Draft' else 'Awaiting WhatsApp Confirmation' end;

  v_history := jsonb_build_array(
    jsonb_build_object(
      'status', case when p_save_as_draft then 'Draft' else 'Submitted' end,
      'note', case when p_save_as_draft then 'Saved as draft by student' else 'Enquiry submitted by student' end,
      'updatedByRole', 'student',
      'updatedAt', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    )
  );

  insert into public.enquiries (
    enquiry_id,
    student_id,
    personal_info,
    project_info,
    selected_services,
    pricing,
    files,
    delivered_files,
    status,
    whatsapp,
    status_history,
    consent_accepted,
    consent_accepted_at
  )
  values (
    v_enquiry_id,
    v_uid,
    p_personal_info,
    p_project_info,
    v_services,
    jsonb_build_object('estimatedTotal', v_estimated_total, 'currency', 'INR'),
    '[]'::jsonb,
    '[]'::jsonb,
    v_initial_status,
    jsonb_build_object('confirmationSent', false, 'deliveryMode', 'not_sent', 'linkOpenedCount', 0),
    v_history,
    true,
    now()
  )
  returning * into v_row;

  -- Backfill empty academic/WhatsApp fields on profile (helpful after Google OAuth sign-in)
  update public.profiles
  set
    whatsapp_number = case when whatsapp_number = '' then coalesce(p_personal_info->>'whatsappNumber', '') else whatsapp_number end,
    college_name = case when college_name = '' then coalesce(p_personal_info->>'collegeName', '') else college_name end,
    department = case when department = '' then coalesce(p_personal_info->>'department', '') else department end,
    semester = case when semester = '' then coalesce(p_personal_info->>'semester', '') else semester end,
    university = case when university = '' then coalesce(p_personal_info->>'university', '') else university end,
    consent_accepted_at = coalesce(consent_accepted_at, now())
  where id = v_uid;

  return v_row;
end;
$$;

create or replace function public.attach_student_enquiry_files(
  p_enquiry_id text,
  p_files jsonb
)
returns public.enquiries
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.enquiries;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  update public.enquiries
  set files = coalesce(files, '[]'::jsonb) || coalesce(p_files, '[]'::jsonb)
  where enquiry_id = p_enquiry_id
    and student_id = v_uid
  returning * into v_row;

  if v_row.id is null then
    raise exception 'Enquiry not found or access denied';
  end if;

  return v_row;
end;
$$;

create or replace function public.submit_draft_enquiry(p_enquiry_id text)
returns public.enquiries
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.enquiries;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  update public.enquiries
  set
    status = 'Awaiting WhatsApp Confirmation',
    status_history = coalesce(status_history, '[]'::jsonb) || jsonb_build_array(
      jsonb_build_object(
        'status', 'Submitted',
        'note', 'Draft submitted by student',
        'updatedByRole', 'student',
        'updatedAt', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      ),
      jsonb_build_object(
        'status', 'Awaiting WhatsApp Confirmation',
        'note', 'Awaiting verified WhatsApp confirmation',
        'updatedByRole', 'system',
        'updatedAt', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      )
    )
  where enquiry_id = p_enquiry_id
    and student_id = v_uid
    and status = 'Draft'
  returning * into v_row;

  if v_row.id is null then
    raise exception 'Draft enquiry not found or already submitted';
  end if;

  return v_row;
end;
$$;

-- Opening wa.me link ONLY logs click telemetry; NEVER confirms an enquiry
create or replace function public.record_whatsapp_link_opened(p_enquiry_id text)
returns public.enquiries
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.enquiries;
  v_count integer;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_row
  from public.enquiries
  where enquiry_id = p_enquiry_id
    and student_id = v_uid;

  if v_row.id is null then
    raise exception 'Enquiry not found';
  end if;

  v_count := coalesce((v_row.whatsapp->>'linkOpenedCount')::integer, 0) + 1;

  update public.enquiries
  set whatsapp = coalesce(whatsapp, '{}'::jsonb) || jsonb_build_object(
    'linkOpenedAt', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'linkOpenedCount', v_count
  )
  where id = v_row.id
  returning * into v_row;

  return v_row;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Admin Analytics RPC
-- ---------------------------------------------------------------------------
create or replace function public.get_admin_analytics()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Forbidden: administrator access required';
  end if;

  return (
    select jsonb_build_object(
      'totalEnquiries', count(*)::integer,
      'newEnquiries', count(*) filter (where status in ('Submitted', 'Awaiting WhatsApp Confirmation'))::integer,
      'confirmedEnquiries', count(*) filter (where status = 'Confirmed')::integer,
      'pendingConfirmations', count(*) filter (where status = 'Awaiting WhatsApp Confirmation')::integer,
      'contactedStudents', count(*) filter (where status = 'Contacted')::integer,
      'activeProjects', count(*) filter (where status in ('Under Review', 'Work in Progress'))::integer,
      'completedProjects', count(*) filter (where status = 'Completed')::integer,
      'estimatedBusinessValue', coalesce(
        sum(
          coalesce(
            (pricing->>'finalQuote')::numeric,
            (pricing->>'customQuote')::numeric,
            (pricing->>'estimatedTotal')::numeric,
            0
          )
        ) filter (where status not in ('Cancelled', 'Draft')),
        0
      )::integer
    )
    from public.enquiries
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Contact Messages
-- ---------------------------------------------------------------------------
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  whatsapp_number text default '',
  subject text not null,
  message text not null,
  created_at timestamptz not null default now()
);

alter table public.contact_messages enable row level security;

drop policy if exists "Anyone submits contact message" on public.contact_messages;
create policy "Anyone submits contact message"
  on public.contact_messages for insert
  with check (true);

drop policy if exists "Admin reads contact messages" on public.contact_messages;
create policy "Admin reads contact messages"
  on public.contact_messages for select
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- 7. Private Storage Bucket & RLS Policies (`campuscraft-private`)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('campuscraft-private', 'campuscraft-private', false, 26214400)
on conflict (id) do update
  set public = false,
      file_size_limit = 26214400;

drop policy if exists "Students upload to own folder or admin uploads all" on storage.objects;
create policy "Students upload to own folder or admin uploads all"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'campuscraft-private'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );

drop policy if exists "Students download from own folder or admin reads all" on storage.objects;
create policy "Students download from own folder or admin reads all"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'campuscraft-private'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );

drop policy if exists "Students or admins delete own storage objects" on storage.objects;
create policy "Students or admins delete own storage objects"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'campuscraft-private'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );
