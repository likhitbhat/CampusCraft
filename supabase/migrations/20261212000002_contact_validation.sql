-- Input length & format constraints on public contact submissions
alter table public.contact_messages
  drop constraint if exists chk_contact_name_len,
  drop constraint if exists chk_contact_email_len,
  drop constraint if exists chk_contact_subject_len,
  drop constraint if exists chk_contact_message_len;

alter table public.contact_messages
  add constraint chk_contact_name_len check (char_length(trim(name)) between 2 and 120),
  add constraint chk_contact_email_len check (char_length(trim(email)) between 5 and 200 and position('@' in email) > 1),
  add constraint chk_contact_subject_len check (char_length(trim(subject)) between 2 and 200),
  add constraint chk_contact_message_len check (char_length(trim(message)) between 5 and 4000);
