-- Harden RLS and revoke unnecessary anon/public execute grants on SECURITY DEFINER RPCs
alter table public.enquiry_counters enable row level security;

alter function public.set_updated_at() set search_path = public;

revoke all on function public.next_enquiry_id() from public, anon, authenticated;

revoke all on function public.create_student_enquiry(jsonb, jsonb, uuid[], boolean, boolean, text) from public, anon;
grant execute on function public.create_student_enquiry(jsonb, jsonb, uuid[], boolean, boolean, text) to authenticated;

revoke all on function public.attach_student_enquiry_files(text, jsonb) from public, anon;
grant execute on function public.attach_student_enquiry_files(text, jsonb) to authenticated;

revoke all on function public.submit_draft_enquiry(text) from public, anon;
grant execute on function public.submit_draft_enquiry(text) to authenticated;

revoke all on function public.record_whatsapp_link_opened(text) from public, anon;
grant execute on function public.record_whatsapp_link_opened(text) to authenticated;

revoke all on function public.get_admin_analytics() from public, anon;
grant execute on function public.get_admin_analytics() to authenticated;
