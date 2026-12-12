# CampusCraft – College Project Documentation Service Platform

CampusCraft is a full-stack academic project documentation platform where college students explore services, view starting price estimates, submit project requirements and college templates, confirm enquiries via WhatsApp Business Cloud API, and collaborate with an administrator who manages everything from a secure admin dashboard.

> **MVP Scope Note:** No online payment gateway (Razorpay, Stripe, UPI, etc.) is integrated. Displayed prices are starting estimates only; the administrator personally contacts students after WhatsApp confirmation to finalize scope and pricing.

---

## Folder Structure

```text
CampusCraft/
├── package.json
├── README.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   ├── tests/
│   │   └── api.test.ts
│   └── src/
│       ├── app.ts
│       ├── server.ts
│       ├── config/
│       │   ├── db.ts
│       │   └── env.ts
│       ├── controllers/
│       │   ├── adminController.ts
│       │   ├── authController.ts
│       │   ├── contactController.ts
│       │   ├── enquiryController.ts
│       │   ├── serviceController.ts
│       │   └── webhookController.ts
│       ├── middleware/
│       │   ├── auth.ts
│       │   ├── rateLimit.ts
│       │   ├── upload.ts
│       │   └── validate.ts
│       ├── models/
│       │   ├── ContactMessage.ts
│       │   ├── Counter.ts
│       │   ├── Enquiry.ts
│       │   ├── Service.ts
│       │   └── User.ts
│       ├── routes/
│       │   ├── adminRoutes.ts
│       │   ├── authRoutes.ts
│       │   ├── contactRoutes.ts
│       │   ├── enquiryRoutes.ts
│       │   ├── serviceRoutes.ts
│       │   └── webhookRoutes.ts
│       ├── services/
│       │   ├── storageService.ts
│       │   └── whatsappService.ts
│       └── utils/
│           ├── asyncHandler.ts
│           ├── seed.ts
│           └── seedCli.ts
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── tsconfig.json
    ├── tsconfig.app.json
    ├── tsconfig.node.json
    ├── vercel.json
    ├── vite.config.ts
    └── src/
        ├── App.tsx
        ├── main.tsx
        ├── index.css
        ├── types/index.ts
        ├── lib/
        │   ├── api.ts
        │   └── utils.ts
        ├── context/
        │   └── AuthContext.tsx
        ├── components/
        │   ├── ui/ (button, card, input, badge, alert, progress, accordion, dialog)
        │   ├── layout/ (Navbar, Footer, MainLayout, ProtectedRoute)
        │   └── enquiry/ (StatusBadge, FileUploader, WhatsAppConfirmationCard)
        └── pages/ (All 15 Student, Public, and Admin pages)
```

---

## Pages Implemented

1. **Home** (`/`) – Hero, Services, How It Works, Pricing, Why Choose Us, FAQ, Contact & WhatsApp CTA, Footer
2. **About Us** (`/about`)
3. **Services** (`/services`)
4. **Pricing** (`/pricing`) – Interactive estimate calculator with disclaimer
5. **How It Works** (`/how-it-works`) – 10-step transparent workflow
6. **Contact Us** (`/contact`) – Contact form + direct WhatsApp support
7. **Student Registration** (`/register`) – Includes privacy & data consent checkbox
8. **Student Login** (`/login`)
9. **Student Dashboard** (`/dashboard`) – Track enquiries, WhatsApp status, admin responses, downloads
10. **Submit Project** (`/submit`) – 5-step wizard with categorized multi-file upload progress & validation
11. **Enquiry Details** (`/enquiries/:id`) – Full spec, WhatsApp confirmation card, timeline, private downloads
12. **Admin Login** (`/admin/login`)
13. **Admin Dashboard** (`/admin`) – 8 analytics cards + recent enquiries
14. **Enquiry Management** (`/admin/enquiries`) – Filters (`Pending`, `Confirmed`, `Contacted`, `In Progress`, `Completed`), search (`name`, `phone`, `enquiryId`), notes, custom quotes, file downloads, deliverable uploads, WhatsApp contact
15. **Pricing Management** (`/admin/pricing`) – Edit starting prices, toggle active state, add new services

---

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and configure:

| Variable | Description |
|---|---|
| `PORT` | Backend HTTP port (default `5000`) |
| `NODE_ENV` | `development` \| `test` \| `production` |
| `FRONTEND_URL` | Allowed CORS origin(s), e.g. `http://localhost:5173` |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `USE_IN_MEMORY_DB` | Set `true` for local zero-config testing without MongoDB |
| `JWT_SECRET` | Strong random secret (16+ chars) |
| `JWT_EXPIRES_IN` | Token lifetime (default `7d`) |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Initial seeded admin credentials |
| `ADMIN_WHATSAPP_NUMBER` | Admin WhatsApp number with country code (`+91...`) |
| `WHATSAPP_API_VERSION` | Meta Graph API version (`v21.0`) |
| `WHATSAPP_PHONE_NUMBER_ID` | Meta WhatsApp Business Phone Number ID |
| `WHATSAPP_ACCESS_TOKEN` | Meta Cloud API permanent/system-user token |
| `WHATSAPP_VERIFY_TOKEN` | Webhook verification token configured in Meta App Dashboard |
| `WHATSAPP_APP_SECRET` | Meta App Secret for verifying `X-Hub-Signature-256` on webhooks |
| `WHATSAPP_CONFIRM_TEMPLATE_NAME` | Optional approved template name for initial student confirmation |
| `WHATSAPP_ADMIN_TEMPLATE_NAME` | Optional approved template name for admin notification |
| `WHATSAPP_BUSINESS_NUMBER` | Digits with country code for fallback click-to-chat link |
| `STORAGE_PROVIDER` | `local` \| `supabase` \| `cloudinary` |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET` | Private Supabase Storage bucket config |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_FOLDER` | Authenticated Cloudinary private storage config |

Frontend (`frontend/.env.example` → `frontend/.env`):
- `VITE_API_URL`: `/api` in dev (Vite proxy) or `https://your-backend.onrender.com/api` in production.

---

## WhatsApp Business Cloud API Setup

1. Create an app in **Meta for Developers** and add the **WhatsApp** product.
2. Copy your **Phone Number ID**, **Access Token**, and **App Secret** into `backend/.env`.
3. Configure your Webhook URL in Meta App Dashboard:
   - Callback URL: `https://<your-render-domain>/api/webhooks/whatsapp`
   - Verify Token: match `WHATSAPP_VERIFY_TOKEN`
   - Subscribe to webhook field: `messages`
4. **Confirmation Guarantee**:
   - Opening a `wa.me` fallback link only logs `linkOpenedAt` / `linkOpenedCount` via `POST /api/enquiries/:enquiryId/whatsapp-opened`.
   - Enquiries transition to `Confirmed` **only** when `POST /api/webhooks/whatsapp` verifies the Meta signature and receives an actual `confirm_<ENQUIRY_ID>` button reply or `CONFIRM <ENQUIRY_ID>` text from the student's registered WhatsApp number.
   - Immediately upon confirmation, the server sends the complete formatted alert (`NEW PROJECT ENQUIRY CONFIRMED`) to `ADMIN_WHATSAPP_NUMBER`.

---

## Local Setup & Verification

```bash
# 1. Install dependencies
cd backend && npm install
cd ../frontend && npm install

# 2. Run backend tests (uses in-memory MongoDB automatically)
cd ../backend
npm test

# 3. Run backend dev server (set USE_IN_MEMORY_DB=true in backend/.env if no local MongoDB)
npm run dev

# 4. Run frontend dev server (in another terminal)
cd ../frontend
npm run dev
```

---

## Sample Login Credentials (Local Development)

Running the backend seed/server automatically creates these sample accounts in development mode:

| Role | Login URL | Email | Password |
|---|---|---|---|
| **Student** | `/login` | `student@campuscraft.in` | `Student@123!` |
| **Administrator** | `/admin/login` | `admin@campuscraft.in` | `Admin@CampusCraft2026!` *(from `.env`)* |

> **Security Note:** Change `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `JWT_SECRET` in `backend/.env` before deploying to production. The sample student account is only seeded when `NODE_ENV !== "production"`.

---

## Deployment Guide

### 1. Database (MongoDB Atlas)
1. Create a free/shared cluster on MongoDB Atlas.
2. Create a database user and whitelist Render egress IPs (or `0.0.0.0/0` with strong credentials).
3. Copy the SRV URI into `MONGODB_URI`.

### 2. Backend (Render)
1. Create a new **Web Service** pointing to `backend/` (or repo root with root directory `backend`).
2. Build command: `npm install && npm run build`
3. Start command: `npm start`
4. Add all environment variables from `backend/.env.example`, setting `NODE_ENV=production`, `STORAGE_PROVIDER=supabase` (or `cloudinary`), and `FRONTEND_URL=https://your-app.vercel.app`.

### 3. Frontend (Vercel)
1. Import the repository on Vercel with **Root Directory** set to `frontend`.
2. Build command: `npm run build` | Output directory: `dist`.
3. Set `VITE_API_URL=https://your-render-service.onrender.com/api`.
4. `frontend/vercel.json` is pre-configured to rewrite SPA routes to `/index.html`.
