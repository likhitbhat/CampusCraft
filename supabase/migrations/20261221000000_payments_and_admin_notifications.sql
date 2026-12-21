-- CampusCraft Phase 2 Migration: Online Payments (Razorpay) + Multi-Channel Admin Notifications

-- ---------------------------------------------------------------------------
-- 1. Extend public.enquiries with verified payment state
-- ---------------------------------------------------------------------------
alter table public.enquiries
  add column if not exists payment_status text not null default 'unpaid',
  add column if not exists payable_amount_paise integer not null default 0,
  add column if not exists paid_amount_paise integer not null default 0,
  add column if not exists payment_verified_at timestamptz,
  add column if not exists receipt_number text;

alter table public.enquiries
  drop constraint if exists chk_enquiries_payment_status,
  drop constraint if exists chk_enquiries_payable_amount_nonneg,
  drop constraint if exists chk_enquiries_paid_amount_nonneg;

alter table public.enquiries
  add constraint chk_enquiries_payment_status
    check (payment_status in ('unpaid', 'pending', 'paid', 'partially_paid', 'failed', 'refunded')),
  add constraint chk_enquiries_payable_amount_nonneg
    check (payable_amount_paise >= 0),
  add constraint chk_enquiries_paid_amount_nonneg
    check (paid_amount_paise >= 0);

create index if not exists idx_enquiries_payment_status on public.enquiries(payment_status, created_at desc);
create index if not exists idx_enquiries_receipt_number on public.enquiries(receipt_number);

-- Backfill payable_amount_paise on existing enquiries safely
update public.enquiries
set payable_amount_paise = greatest(
  0,
  round(
    coalesce(
      (pricing->>'finalQuote')::numeric,
      (pricing->>'customQuote')::numeric,
      (pricing->>'estimatedTotal')::numeric,
      0
    ) * 100
  )::integer
)
where payable_amount_paise = 0;

-- Guard payment verification columns so only service_role (auth.uid() is null) can mutate verified payment status
create or replace function public.guard_enquiry_payment_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (
    new.payment_status is distinct from old.payment_status
    or new.paid_amount_paise is distinct from old.paid_amount_paise
    or new.payment_verified_at is distinct from old.payment_verified_at
    or new.receipt_number is distinct from old.receipt_number
  ) then
    if auth.uid() is not null then
      raise exception 'Forbidden: verified payment status may only be updated by server payment verification';
    end if;
  end if;

  -- Keep payable_amount_paise aligned whenever pricing JSON changes
  if new.pricing is distinct from old.pricing then
    new.payable_amount_paise := greatest(
      0,
      round(
        coalesce(
          (new.pricing->>'finalQuote')::numeric,
          (new.pricing->>'customQuote')::numeric,
          (new.pricing->>'estimatedTotal')::numeric,
          0
        ) * 100
      )::integer
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_enquiry_payment_fields on public.enquiries;
create trigger trg_guard_enquiry_payment_fields
  before update on public.enquiries
  for each row execute function public.guard_enquiry_payment_fields();

-- Ensure create_student_enquiry sets payable_amount_paise cleanly on initial insert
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
  v_initial_status := case when p_save_as_draft then 'Draft' else 'Submitted' end;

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
    payable_amount_paise,
    payment_status,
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
    greatest(0, v_estimated_total * 100),
    'unpaid',
    '[]'::jsonb,
    '[]'::jsonb,
    v_initial_status,
    jsonb_build_object('confirmationSent', false, 'deliveryMode', 'not_sent', 'linkOpenedCount', 0),
    v_history,
    true,
    now()
  )
  returning * into v_row;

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

-- ---------------------------------------------------------------------------
-- 2. Payment Transactions Table (Strict Server-Write Only)
-- ---------------------------------------------------------------------------
create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  enquiry_id text not null references public.enquiries(enquiry_id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  gateway text not null default 'razorpay' check (gateway in ('razorpay')),
  razorpay_order_id text not null unique,
  razorpay_payment_id text unique,
  razorpay_signature text,
  amount_paise integer not null check (amount_paise > 0),
  currency text not null default 'INR',
  status text not null default 'created' check (status in ('created', 'authorized', 'captured', 'failed', 'refunded')),
  method text check (method in ('upi', 'card', 'netbanking', 'wallet')),
  receipt_number text,
  raw_event_id text,
  error_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_payment_transactions_enquiry on public.payment_transactions(enquiry_id, created_at desc);
create index if not exists idx_payment_transactions_student on public.payment_transactions(student_id, created_at desc);
create index if not exists idx_payment_transactions_status on public.payment_transactions(status, created_at desc);

drop trigger if exists trg_payment_transactions_updated_at on public.payment_transactions;
create trigger trg_payment_transactions_updated_at
  before update on public.payment_transactions
  for each row execute function public.set_updated_at();

alter table public.payment_transactions enable row level security;

drop policy if exists "Students read own payment transactions or admin reads all" on public.payment_transactions;
create policy "Students read own payment transactions or admin reads all"
  on public.payment_transactions for select
  using (auth.uid() = student_id or public.is_admin());

-- ---------------------------------------------------------------------------
-- 3. Admin Notifications & Delivery Log Tables
-- ---------------------------------------------------------------------------
create table if not exists public.admin_notifications (
  id uuid primary key default gen_random_uuid(),
  type text not null check (
    type in ('payment_captured', 'payment_failed', 'enquiry_submitted', 'contact_message', 'whatsapp_confirmed')
  ),
  enquiry_id text,
  title text not null,
  message text not null,
  metadata jsonb not null default '{}'::jsonb,
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_notifications_unread_created
  on public.admin_notifications(is_read, created_at desc);
create index if not exists idx_admin_notifications_enquiry
  on public.admin_notifications(enquiry_id, created_at desc);

alter table public.admin_notifications enable row level security;

drop policy if exists "Admins read notifications" on public.admin_notifications;
create policy "Admins read notifications"
  on public.admin_notifications for select
  using (public.is_admin());

drop policy if exists "Admins mark notifications read" on public.admin_notifications;
create policy "Admins mark notifications read"
  on public.admin_notifications for update
  using (public.is_admin())
  with check (public.is_admin());

create table if not exists public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.admin_notifications(id) on delete cascade,
  channel text not null check (
    channel in ('in_app', 'email_admin', 'email_student', 'whatsapp_admin', 'telegram', 'webhook')
  ),
  status text not null check (status in ('sent', 'skipped', 'failed')),
  provider_message_id text,
  error_message text,
  attempt integer not null default 1,
  created_at timestamptz not null default now()
);

create index if not exists idx_notification_deliveries_notif
  on public.notification_deliveries(notification_id, created_at desc);

alter table public.notification_deliveries enable row level security;

drop policy if exists "Admins read notification deliveries" on public.notification_deliveries;
create policy "Admins read notification deliveries"
  on public.notification_deliveries for select
  using (public.is_admin());

-- Enable Supabase Realtime on admin_notifications
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'admin_notifications'
  ) then
    alter publication supabase_realtime add table public.admin_notifications;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 4. Update Admin Analytics RPC with Payment & Unread Notification Metrics
-- ---------------------------------------------------------------------------
create or replace function public.get_admin_analytics()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_unread integer;
begin
  if not public.is_admin() then
    raise exception 'Forbidden: administrator access required';
  end if;

  select count(*)::integer
  into v_unread
  from public.admin_notifications
  where is_read = false;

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
      )::integer,
      'verifiedRevenueInr', coalesce(
        round(sum(paid_amount_paise) filter (where payment_status in ('paid', 'partially_paid')) / 100.0),
        0
      )::integer,
      'pendingPaymentsInr', coalesce(
        round(
          sum(greatest(0, payable_amount_paise - paid_amount_paise))
          filter (where status not in ('Cancelled', 'Draft') and payment_status in ('unpaid', 'pending', 'failed'))
          / 100.0
        ),
        0
      )::integer,
      'paidOrdersCount', count(*) filter (where payment_status = 'paid')::integer,
      'failedOrRefundedCount', count(*) filter (where payment_status in ('failed', 'refunded'))::integer,
      'unreadAdminNotifications', v_unread
    )
    from public.enquiries
  );
end;
$$;

-- Re-assert strict execute permissions
revoke all on function public.guard_enquiry_payment_fields() from public, anon, authenticated;
revoke all on function public.create_student_enquiry(jsonb, jsonb, uuid[], boolean, boolean, text) from public, anon;
grant execute on function public.create_student_enquiry(jsonb, jsonb, uuid[], boolean, boolean, text) to authenticated;
revoke all on function public.get_admin_analytics() from public, anon;
grant execute on function public.get_admin_analytics() to authenticated;
