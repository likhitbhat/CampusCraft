# CampusCraft Supabase Backend Setup

CampusCraft runs its backend on **Supabase** (Authentication + Google OAuth, PostgreSQL + Row Level Security + Realtime, Private Storage, and Edge Functions for Razorpay Online Payments, Meta WhatsApp Cloud API, and Multi-Channel Admin Notifications).

## 1. Database Migrations
Migrations live in `supabase/migrations/`:
- `20261212000000_campuscraft_init.sql` — `profiles`, `services`, `enquiries`, `enquiry_counters`, `contact_messages`, and private Storage bucket `campuscraft-private`.
- `20261212000001_harden_rls_and_grants.sql` — tightened `SECURITY DEFINER` function grants and `search_path`.
- `20261212000002_contact_validation.sql` — server-side contact message length and email constraints.
- `20261221000000_payments_and_admin_notifications.sql` — `payment_transactions`, `admin_notifications` (Realtime enabled), `notification_deliveries`, verified payment columns & guard trigger on `enquiries`, and updated `get_admin_analytics()`.

## 2. Deployed Edge Functions
- `create-payment-order` (`verify_jwt: true`) — server-side Razorpay order creation using authoritative Postgres pricing.
- `verify-payment` (`verify_jwt: true`) — HMAC-SHA256 verification + Razorpay API check + idempotent capture.
- `razorpay-webhook` (`verify_jwt: false`) — authoritative `X-Razorpay-Signature` webhook (`payment.captured`, `order.paid`, `payment.failed`, `refund.processed`).
- `enquiry-notify` (`verify_jwt: true`) — dispatches multi-channel admin alerts + student WhatsApp confirmation request.
- `whatsapp-webhook` (`verify_jwt: false`) — verifies `X-Hub-Signature-256` and dispatches multi-channel admin confirmation alerts.
- `contact-notify` (`verify_jwt: false`) — rate-limited contact submission + multi-channel admin notification.
- `quote-notify` (`verify_jwt: true`) — admin-only alert emailing/WhatsApping a student when a custom quote is ready for payment.

## 3. Supabase Edge Function Secrets
Configure in **Supabase Dashboard -> Edge Functions -> Secrets**:
- Razorpay: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
- Email (Resend): `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `ADMIN_EMAIL=bhatlikhit297@gmail.com`
- WhatsApp Cloud API (optional): `WHATSAPP_BUSINESS_NUMBER=919113872294`, `ADMIN_WHATSAPP_NUMBER=+919113872294`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`
- Instant Push (optional): `ADMIN_TELEGRAM_BOT_TOKEN`, `ADMIN_TELEGRAM_CHAT_ID`, `ADMIN_ALERT_WEBHOOK_URL`
- App & CORS: `APP_URL=https://campuscraft-puce.vercel.app`, `ALLOWED_ORIGIN=https://campuscraft-puce.vercel.app`

Webhook URLs to register externally:
- **Razorpay Dashboard -> Webhooks:** `https://obenqawicxfyyotgatgo.supabase.co/functions/v1/razorpay-webhook` (events: `payment.captured`, `order.paid`, `payment.failed`, `refund.processed`)
- **Meta WhatsApp App -> Webhooks:** `https://obenqawicxfyyotgatgo.supabase.co/functions/v1/whatsapp-webhook`
