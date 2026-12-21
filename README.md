# CampusCraft – College Project Documentation Service Platform

CampusCraft is a full-stack academic documentation and custom project build platform for college students, featuring transparent starting estimates, private college template uploads, **Razorpay online checkout (UPI, GPay, PhonePe, Cards, Netbanking)** with server-side verification, **real-time multi-channel admin notifications**, and a full **Student & Admin Dashboard**.

---

## Architecture

- **Frontend (`frontend/`)**: React, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router (`render.yaml` Static Site + `vercel.json`)
- **Backend (`supabase/`)**: Supabase Auth (Email + Google OAuth PKCE), PostgreSQL with strict Row Level Security (`supabase/migrations/`), Supabase Realtime, Private Storage (`campuscraft-private`), and Deno Edge Functions (`supabase/functions/`)

> Note: `backend/` contains the legacy MongoDB/Express API scaffolding from the initial prototype; the production app runs directly against Supabase.

---

## Pages Implemented

1. **Home** (`/`) – Hero, deliverable specimens, benefits, filterable services ledger, workflow, FAQ, CTA
2. **About Us** (`/about`)
3. **Services** (`/services`)
4. **Pricing** (`/pricing`) – Interactive estimate calculator & quote policy
5. **How It Works** (`/how-it-works`) – 10-step submission, online checkout, and delivery workflow
6. **Contact Us** (`/contact`) – Validated contact form (with rate-limiting + admin alerts) & direct WhatsApp/call links
7. **Student Registration & Login** (`/register`, `/login`) – Email + Google OAuth
8. **Student Dashboard** (`/dashboard`) – Track enquiries, payment statuses, digital receipts, and delivered files
9. **Submit Project** (`/submit`) – 5-step wizard with categorized multi-file uploads (`25 MB` max, magic-byte validation) and instant Razorpay checkout
10. **Enquiry Details** (`/enquiries/:id`) – Specifications, Razorpay payment & receipt block, timeline, private downloads
11. **Admin Console** (`/admin`, `/admin/enquiries`, `/admin/pricing`) – Revenue & enquiry analytics, real-time notification bell + alerts feed, custom quote dispatch, deliverable uploads, and pricing editor

---

## Deploying to Render (Static Site Blueprint)

1. Push to GitHub and open **Render Dashboard -> New -> Blueprint**.
2. Select `likhitbhat/CampusCraft` — `render.yaml` configures:
   - `runtime: static`, `rootDir: frontend`
   - Build command: `npm ci && npm run build`
   - Publish directory: `dist`
   - SPA fallback rewrite (`/* -> /index.html`) + CSP/HSTS security headers
3. Supply `VITE_SUPABASE_ANON_KEY` in Render Environment Variables.
4. Add your Render URL (`https://<your-site>.onrender.com/**`) to **Supabase Dashboard -> Authentication -> URL Configuration -> Redirect URLs**.
5. Configure Razorpay & Email secrets in **Supabase Dashboard -> Edge Functions -> Secrets** (see [supabase/README.md](supabase/README.md)).
