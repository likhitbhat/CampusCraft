# CampusCraft Supabase Backend Setup

CampusCraft runs its entire backend on **Supabase** (Authentication + Google OAuth, PostgreSQL + Row Level Security, Private Storage, and Edge Functions for WhatsApp Business Cloud API confirmations).

## 1. Apply Database Schema, Triggers, RLS & Private Storage
Run [supabase/migrations/20261212000000_campuscraft_init.sql](migrations/20261212000000_campuscraft_init.sql) in the **Supabase SQL Editor** (or via `supabase db push`).

This creates:
- `public.profiles` (with `on_auth_user_created` auto-sync for both email sign-up and **Continue with Google**, plus `guard_profile_role_change` blocking student privilege escalation)
- `public.services` (seeded with Project PPT ₹150, Final-year PPT ₹150, Mini report ₹200, Major report ₹400, Internship ₹200, Abstract ₹50, Synopsis ₹50, Project Building custom quote)
- `public.enquiries` & `public.enquiry_counters` (`CC-YYYY-NNN` atomic IDs + server-side price validation via `create_student_enquiry`)
- `public.contact_messages`
- Private Storage bucket `campuscraft-private` with strict user/admin RLS policies

## 2. Enable "Continue with Google"
1. In **Supabase Dashboard → Authentication → Providers → Google**, toggle **Enabled** and enter your Google Cloud OAuth Client ID and Client Secret.
2. In **Authentication → URL Configuration**:
   - **Site URL:** `https://campuscraft-puce.vercel.app`
   - **Redirect URLs:** `https://campuscraft-puce.vercel.app/**`, `http://localhost:5173/**`

## 3. Promote Your Admin Account
1. Register or sign in once with your coordinator email (or Google account).
2. In the Supabase SQL Editor, run:
```sql
update public.profiles
set role = 'admin'
where email = 'bhatlikhit297@gmail.com';
```

## 4. Deploy WhatsApp Edge Functions (Optional for Meta Cloud API Webhooks)
```bash
supabase functions deploy enquiry-notify
supabase functions deploy whatsapp-webhook
```
Set Edge Function secrets (`supabase secrets set ...`):
- `WHATSAPP_BUSINESS_NUMBER=919113872294`
- `ADMIN_WHATSAPP_NUMBER=+919113872294`
- `WHATSAPP_PHONE_NUMBER_ID=...`
- `WHATSAPP_ACCESS_TOKEN=...`
- `WHATSAPP_APP_SECRET=...`
- `WHATSAPP_VERIFY_TOKEN=...`

Point Meta's WhatsApp webhook callback URL to:
`https://<your-project-ref>.supabase.co/functions/v1/whatsapp-webhook`

If Meta Cloud API secrets are omitted, CampusCraft automatically falls back to a prefilled `wa.me/919113872294` confirmation link without changing status until verified.

## 5. Connect Vercel Frontend
Add these environment variables in **Vercel Project → Settings → Environment Variables** and redeploy:
- `VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co`
- `VITE_SUPABASE_ANON_KEY=<your-anon-key>`
- `VITE_WHATSAPP_BUSINESS_NUMBER=919113872294`
