-- Remove WhatsApp Confirmation Flow from Database Schema & RPCs

-- 1. Migrate any historical 'Awaiting WhatsApp Confirmation' enquiries to 'Submitted'
update public.enquiries
set status = 'Submitted'
where status = 'Awaiting WhatsApp Confirmation';

-- 2. Restrict enquiries.status check constraint (remove 'Awaiting WhatsApp Confirmation')
alter table public.enquiries
  drop constraint if exists enquiries_status_check;

alter table public.enquiries
  add constraint enquiries_status_check check (
    status in (
      'Draft',
      'Submitted',
      'Confirmed',
      'Under Review',
      'Contacted',
      'Work in Progress',
      'Completed',
      'Cancelled'
    )
  );

-- 3. Update submit_draft_enquiry to transition directly to 'Submitted'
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
    status = 'Submitted',
    status_history = coalesce(status_history, '[]'::jsonb) || jsonb_build_array(
      jsonb_build_object(
        'status', 'Submitted',
        'note', 'Draft submitted by student',
        'updatedByRole', 'student',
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

-- 4. Drop obsolete WhatsApp link telemetry RPC
drop function if exists public.record_whatsapp_link_opened(text);

-- 5. Update admin analytics (remove 'Awaiting WhatsApp Confirmation' counts)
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
      'newEnquiries', count(*) filter (where status = 'Submitted')::integer,
      'confirmedEnquiries', count(*) filter (where status = 'Confirmed')::integer,
      'pendingConfirmations', count(*) filter (where payment_status in ('unpaid', 'pending', 'failed') and status not in ('Draft', 'Cancelled'))::integer,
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

revoke all on function public.submit_draft_enquiry(text) from public, anon;
grant execute on function public.submit_draft_enquiry(text) to authenticated;
revoke all on function public.get_admin_analytics() from public, anon;
grant execute on function public.get_admin_analytics() to authenticated;
