# IronCore Fitness — Current Feature Inventory & Technical Audit Report

**Audit Date:** December 2, 2026  
**Codebase Scope:** `client-portal/` (Next.js 16 App Router, API routes, Edge Middleware, components, config, `lib/*`, and `supabase/schema.sql`) + sibling workspace inspection (`whatsapp-bot/`, `workout-engine/`)  
**Audit Standard:** Strictly factual verification against source code currently on disk. Features are classified using exact implementation badges:

- **[Fully Live + DB Synced]** — Implemented end-to-end with server API / external integration / Supabase database persistence (with graceful in-memory/local fallback when env vars are omitted).
- **[UI / Local-Only]** — Interactive frontend UI or browser `localStorage` / hardcoded mock data only; not persisted to backend database or external APIs.
- **[Not Implemented]** — Absent from the codebase today.

---

## 1. Application Architecture & Roles (RBAC & Auth)

### 1.1 Supported User Roles & Authentication Mechanisms

| Role | Status | Auth Mechanism | Session Storage & Middleware Guard | Logout Flow |
|---|---|---|---|---|
| **Public / Visitor** | **[Fully Live + DB Synced]** | Unauthenticated access | Public routes excluded from `middleware.ts` matcher | N/A |
| **Member / Athlete** | **[Fully Live + DB Synced]** | 1. **WhatsApp OTP Login (`/login`)**: 10-digit Indian mobile validation (`/^[6-9]\d{9}$/`) -> `POST /api/auth/send-otp` generates CSPRNG 4-digit OTP (`crypto.randomInt`), dispatches via Meta WhatsApp Cloud API v20.0, sets stateless HMAC-SHA256 cookie `ironcore_otp_sig` (5-min TTL). Verification via `POST /api/auth/verify-otp` (`crypto.timingSafeEqual`).<br>2. **Post-Payment Auto-Login**: `RazorpayPaymentBtn` calls `POST /api/auth/auto-login` immediately after Razorpay checkout success. | **Server**: `ironcore_member_token` (`HttpOnly`, `SameSite=Lax`, 7-day TTL, HMAC-SHA256 signed). Guarded by `src/middleware.ts` on `/portal/:path*`.<br>**Client**: `localStorage["ironcore_active_member"]` & `localStorage["ironcore_member_session"]`. | `POST /api/auth/logout` clears `ironcore_member_token`, `ironcore_admin_token`, and `ironcore_otp_sig` cookies; client clears `localStorage` session keys and redirects to `/login`. |
| **Owner / Admin** | **[Fully Live + DB Synced]** | **Email + Password (`/admin/login`)**: `POST /api/admin/login` validates against single env credential pair (`ADMIN_EMAIL` fallback `admin@ironcore.fit`, `ADMIN_PASSWORD` fallback `ironcore2026`) using constant-time `crypto.timingSafeEqual`. | **Server**: `ironcore_admin_token` (`HttpOnly`, `SameSite=Lax`, 7-day TTL). Guarded by `src/middleware.ts` on `/admin/:path*` (excluding `/admin/login`). Note: Valid `ironcore_admin_token` is also permitted by middleware to access `/portal/:path*`.<br>**Client**: `localStorage["ironcore_admin_session"]`. | `Sign Out` button in `/admin` calls `POST /api/auth/logout`, clears `localStorage["ironcore_admin_session"]`, and redirects to `/admin/login`. |
| **Trainer** | **[Not Implemented]** | No separate trainer account, login, or role claim exists. | N/A | N/A |
| **Reception / Front-Desk** | **[Not Implemented]** | No restricted staff RBAC role exists (`/admin/login` copy states *"Owner & Desk Clearance Only"*, sharing the single master Admin credential). | N/A | N/A |

**Security & Auth Caveats Observed in Code:**
- **API Route Authorization Gap:** `src/middleware.ts` matcher only covers `["/admin/:path*", "/portal/:path*"]`, **not** `/api/:path*`. Only `/api/whatsapp/send-reminder` and `/api/send-reminder` verify `ironcore_admin_token` inside their route handlers. Endpoints `/api/members` (`GET/POST/DELETE`), `/api/payment/record`, `/api/payment/transactions`, `/api/payment/create-order`, and `/api/auth/auto-login` do **not** validate session cookies.
- **OTP Rate Limiter Scope:** `checkRateLimit()` (`src/lib/auth-store.ts`) enforces 5 OTP requests per 10 minutes per phone number using an in-memory `Map` (resets across serverless cold starts).
- **Login Roster Sync Gap:** `/login` (`handleVerifyOtp`) resolves the logged-in member record from `localStorage["ironcore_members_db"]` rather than querying `GET /api/members`, falling back to a default object (`status: "Due"`) on fresh devices.

### 1.2 Complete Route Inventory (30 App Routes)

| Role Scope | Route | File | Purpose & Implemented Capabilities |
|---|---|---|---|
| **Public** | `/` | `src/app/page.tsx` | Marketing landing page, 1-Day VIP Free Trial Pass modal (WhatsApp Web redirect), feature showcase cards, membership pricing cards with Razorpay checkout, legal footer. |
| **Public** | `/login` | `src/app/login/page.tsx` | Two-step WhatsApp OTP sign-in for athletes (Phone input -> 4-digit OTP + 30s resend countdown). |
| **Public** | `/admin/login` | `src/app/admin/login/page.tsx` | Email & password sign-in gateway for gym owner / desk. |
| **Public** | `/contact` | `src/app/contact/page.tsx` | Gym contact details (phone, email, Matunga Mumbai address) for Razorpay compliance. |
| **Public** | `/terms` | `src/app/terms/page.tsx` | Terms & Conditions page. |
| **Public** | `/privacy` | `src/app/privacy/page.tsx` | Privacy Policy page. |
| **Public** | `/refund` | `src/app/refund/page.tsx` | Refund & Cancellation Policy page. |
| **Public / Global** | `*` (404 / Error) | `src/app/not-found.tsx`, `src/app/error.tsx` | Dark-mode branded 404 page ("Station Not Found") and global React error boundary with reset action. |
| **Member** | `/portal` (Layout) | `src/app/portal/layout.tsx` | Persistent top header (`Hub`, `Exercises`, `History`, `Billing`, `Profile` + `Sign Out`) and fixed mobile bottom tab bar. |
| **Member** | `/portal` | `src/app/portal/page.tsx` | Athlete dashboard: plan & urgency countdown badge, 1-click Razorpay pass renewal, daily check-in streak card, dynamic Top 3 streak leaderboard, target weight slider, daily weight logger, 4 navigation cards, floating coach/desk chat drawer. |
| **Member** | `/portal/exercises` | `src/app/portal/exercises/page.tsx` | Searchable 5,632-exercise biomechanics library with body-part & equipment filters, 30-per-page pagination, video/thumbnail modal with tactical cues & 30s/60s/90s rest timer. |
| **Member** | `/portal/history` | `src/app/portal/history/page.tsx` | Live workout tracker with circular SVG stopwatch & auto 60s rest timer, set/rep/kg logger, draft vs completed saves, manual quick-log modal, session inspector/resume, `window.print()` PDF export. |
| **Member** | `/portal/stats` | `src/app/portal/stats/page.tsx` | Interactive male/female front & back SVG anatomical muscle volume heatmap across 16 muscle groups with category filters & exercise chips. |
| **Member** | `/portal/billing` | `src/app/portal/billing/page.tsx` | Member payment history table, lifetime spend metric, quick pass renewal button, printable Tax Invoice / Voucher modal. |
| **Member** | `/portal/profile` | `src/app/portal/profile/page.tsx` | Read-only membership badge + editable biometrics/goals form (Name, Fitness Goal, Age, Height, Target Weight, Emergency Contact). |
| **Member** | `/portal/support` | `src/app/portal/support/page.tsx` | Full-screen simulated coach & desk chat interface with quick inquiry chips and direct WhatsApp Web link. |
| **Admin** | `/admin` | `src/app/admin/page.tsx` | Owner CRM & Billing Dashboard: 4 KPI cards, Member Renewals table (with urgency countdown, CRUD, cash entry, WhatsApp reminders, bulk remind, roster CSV), Collections table (with Razorpay link & revenue CSV), Top 3 Streak Cup leaderboard. |
| **Admin** | `/admin/chat` | `src/app/admin/chat/page.tsx` | Split-pane WhatsApp CRM inbox UI with unread counters, 24h Meta window indicator, quick message templates, and direct `wa.me` launch. |
| **API** | `/api/auth/*` | `send-otp`, `verify-otp`, `auto-login`, `logout` | Stateless WhatsApp OTP dispatch & HMAC verification, post-payment cookie issuance, session cookie clearing. |
| **API** | `/api/admin/login` | `src/app/api/admin/login/route.ts` | Admin email/password verification & cookie issuance. |
| **API** | `/api/members` | `src/app/api/members/route.ts` | `GET` roster, `POST` upsert member, `DELETE` member by `id`. |
| **API** | `/api/payment/*` | `create-order`, `record`, `transactions`, `webhook` | Razorpay order creation, manual/client payment recording, transaction listing, HMAC-verified Razorpay webhook capture. |
| **API** | `/api/whatsapp/send-reminder` & `/api/send-reminder` | `src/app/api/whatsapp/send-reminder/route.ts`, `src/app/api/send-reminder/route.ts` | Admin-authenticated Meta Cloud API reminder dispatch (`v20.0` active in UI; `v22.0` legacy/unused in `/api/send-reminder`). |
| **API** | `/api/media/[type]/[filename]` | `src/app/api/media/[type]/[filename]/route.ts` | Serves local `.mp4` (HTTP Range 206) / `.webp` if present in `../workout-engine/catalogue/media`, or HTTP 307 redirects to `cdn.jsdelivr.net`. |

---

## 2. Public Landing, Plans & Online Joining Flow

| Capability | Status | Implementation Details |
|---|---|---|
| **Membership Plans & Pricing Config** | **[Fully Live + DB Synced]** | `src/gymConfig.ts` defines gym branding (`IRONCORE FITNESS`) and two monthly plans (`pricing.standard = "1"`, `pricing.smartPass = "1,999"`).<br>*Codebase discrepancy*: Landing page (`src/app/page.tsx`) charges **₹1** for `Standard Gym Plan` (live test price) and **₹1,999** for `Smart Athlete Pass`. However, `/portal` and `/portal/billing` renewal buttons pass **₹1,499** for non-Smart plans, `/admin` cash modal defaults to **₹1,499**, and `/admin/chat` quick templates mention **₹2,499**. Duration is fixed to **30 days** (`+ 30 * 24 * 60 * 60 * 1000` ms) everywhere. |
| **Coupon Codes / Discounts / Multi-Duration Plans** | **[Not Implemented]** | No promo code input, percentage/flat discount logic, GST breakdown, or quarterly/annual duration selector exists. |
| **1-Day Free VIP Trial Pass Lead Capture** | **[UI / Local-Only]** | `src/app/page.tsx` captures `name` and `phone` in React state and displays a digital pass modal (`IC-XXXX`) with a `"Send Pass to WhatsApp"` button opening `wa.me`. Leads are **not** saved to Supabase, `localStorage`, or `/api/members`. |
| **Online Payment Gateway (Razorpay / UPI)** | **[Fully Live + DB Synced]** | `RazorpayPaymentBtn.tsx` dynamically loads `https://checkout.razorpay.com/v1/checkout.js`, creates orders via `POST /api/payment/create-order` (converting INR to paise and attaching `memberId`, `memberName`, `memberPhone`, `planName` in `notes`), opens Razorpay checkout (supports Cards/UPI/Netbanking via Razorpay), and listens via `POST /api/payment/webhook` (`x-razorpay-signature` HMAC-SHA256 verification on `payment.captured` / `order.paid`). |
| **Pre-Checkout Guest Capture Modal** | **[UI / Local-Only]** | If `memberName` or a valid 10-digit `memberPhone` is missing when clicking Pay Now, `RazorpayPaymentBtn` opens an inline `"FAST CHECKOUT"` modal requiring Full Name and 10-digit Indian WhatsApp number before creating the Razorpay order. |
| **Post-Payment Auto-Provisioning & Onboarding** | **[Fully Live + DB Synced]** | On Razorpay `handler` callback:<br>1. Upserts member (`status: "Paid"`, `dueDate: +30 days`) into `localStorage["ironcore_members_db"]`, `localStorage["ironcore_active_member"]`, and `localStorage["ironcore_payments_db"]`.<br>2. Calls `POST /api/auth/auto-login` to issue `ironcore_member_token` cookie.<br>3. Calls `POST /api/payment/record` -> `savePaymentToDb` + `saveMemberToDb` + `sendWelcomeWhatsAppMessage` (`src/lib/whatsapp.ts`).<br>4. Displays dark-mode Official Gym Receipt modal with Payment ID copy button and 3-second auto-redirect to `/portal`.<br>*Note*: Both `/api/payment/record` and `/api/payment/webhook` hardcode `streakDays: 1` when calling `saveMemberToDb`, which can reset an existing member's streak on renewal. |

---

## 3. Member Portal Capabilities (`/portal/*`)

| Capability | Status | Implementation Details |
|---|---|---|
| **Daily Check-in & Streaks** | **[UI / Local-Only]** | `/portal` has a `"Check In At Gym"` button (`handleDailyCheckIn`). Prevents duplicate same-day check-ins via `localStorage["ironcore_last_checkin_date"]` (`YYYY-MM-DD`) and increments `streakDays` by 1 in `localStorage["ironcore_active_member"]` & `localStorage["ironcore_members_db"]`. **Does not** call `POST /api/members` to persist the incremented streak to Supabase. |
| **Attendance Timestamps, Batch/Timing, QR or Biometric Check-in** | **[Not Implemented]** | No check-in timestamps, attendance calendar/log table, morning/evening slot tracking, QR scanner, or biometric device integration exists. |
| **Exercise Library (5,632 Movements)** | **[UI / Local-Only]** | `/portal/exercises` loads bundled `EXDB` (5,632 exercises from `src/lib/exercises-data.js`), supports instant search (name, target, synergists), 11 body-part chips, 10 equipment chips, 30-item pagination, `.mp4`/`.webp` CDN media (`cdn.jsdelivr.net`) with animated SVG radar fallback, muscle-specific 3-step form cues, built-in 30s/60s/90s set rest timer, and clipboard copy. |
| **Interactive Workout & Set/Rep Tracker** | **[UI / Local-Only]** | `/portal/history` features a circular SVG stopwatch, pause/resume/reset controls, automatic 60s rest countdown when marking a set done, add/remove exercises & sets, editable reps/kg only via initial defaults or `"Quick Manual Log"` modal (note: inline set rows in live mode display `weightKg` & `reps` as static text without inline number editors), Draft (`In-Progress`) vs Completed session saves, session inspection/resume modal, and `window.print()` PDF export. Persisted solely in `localStorage["ironcore_workout_history"]` — **not** wired to Supabase `public.workouts` table. |
| **3D/Vector Muscle Volume Heatmap** | **[UI / Local-Only]** | `/portal/stats` renders Male/Female Front & Back SVG muscle anatomy (`src/lib/body-paths.js`) across 16 muscle groups with 5-tier intensity coloring, auto-view alignment, category filtering, and recommended exercises. **Important:** Volumes (`DEFAULT_VOLUME`, `TARGET_VOLUME`) are hardcoded static constants, not computed from `/portal/history` logs. |
| **Assigned Daily Plans & Trainer Assignment** | **[Not Implemented]** | No coach-assigned workout split, calendar schedule, or assigned trainer metadata exists. |
| **Diet, Meal Plans & Macro/Calorie Tracking** | **[Not Implemented]** | No meal planner, macro targets, calorie counter, or trainer-assigned diet module exists. |
| **Profile & Biometrics Management** | **[Fully Live + DB Synced]** | `/portal/profile` displays read-only membership tier/status/phone/dueDate/streak and lets athletes update Full Name, Primary Fitness Goal, Age, Height (cm), Target Weight (kg), and Emergency Contact. Saves to `localStorage` and calls `POST /api/members` -> Supabase `members` table. |
| **Dashboard Target Weight Slider & Daily Weigh-in Log** | **[UI / Local-Only]** | `/portal` includes a target weight range slider (`45–120 kg`) and morning body weight logger (`handleAddWeightLog`, `handleSaveGoal`). Updates `localStorage` only (no `POST /api/members` call; `supabase/schema.sql` lacks a `weight_history` column). |
| **Billing History, Tax Voucher & Printable Receipts** | **[Fully Live + DB Synced]** | `/portal/billing` merges `localStorage["ironcore_payments_db"]` with `GET /api/payment/transactions` (Supabase `payments` / memory store), filters by member phone, displays lifetime spend, and opens a printable Tax Invoice / Voucher modal (`window.print()`). |
| **In-Portal Membership Renewal & Urgency Badge** | **[Fully Live + DB Synced]** | `/portal` and `/portal/billing` embed `RazorpayPaymentBtn` for 30-day extension. `/portal` displays `calculateDaysLeft(member.dueDate)` urgency badge (`Overdue (Xd)`, `Expires Today`, `Expires in X Days`, `X Days Left`). |
| **Coach & Desk Support Chat (`/portal` Drawer & `/portal/support`)** | **[UI / Local-Only]** | Both surfaces read/write `localStorage["ironcore_crm_chat_roster"]`, trigger a hardcoded auto-reply after 1.2s, and provide a `wa.me` link for real WhatsApp escalation. Does **not** persist to a database or call Meta WhatsApp Cloud API. |

---

## 4. Front-Desk / Reception & Billing Operations

| Capability | Status | Implementation Details |
|---|---|---|
| **Daily Attendance Register (Check-ins, Morning/Evening Split, Timestamps)** | **[Not Implemented]** | Admin CRM has no attendance log table, daily check-in feed, shift/batch filter, or visit timestamps. |
| **Offline / Counter Fee Entry (`Record Cash / Desk`)** | **[Fully Live + DB Synced]** | `/admin` `"Record Cash / Desk"` modal (and quick `💵` button per member row) lets staff pick an existing member or new walk-in, select Plan (`Smart Athlete Pass`, `Standard Gym Plan`, `Elite VIP Pass`), Payment Method (`Cash at Desk`, `Desk UPI / QR`, `Desk Card POS`), Amount, and Notes. Submits to `POST /api/payment/record` (records `CASH_XXXXXX` payment ID in `payments` table, activates member `status: "Paid"` for 30 days in `members` table, and fires `sendWelcomeWhatsAppMessage` via Meta Cloud API).<br>*Caveats*: `cashForm.notes` input is captured in React state but **discarded** (not included in `cashTx` or DB schema); payment method is concatenated into `planName` and `status` strings rather than stored in a dedicated column. |
| **Renewal Tracking & Upcoming Expiries** | **[Fully Live + DB Synced]** | `/admin` Member Renewals table shows all members with `dueDate`, live `calculateDaysLeft` badge (`Overdue`, `Expires Today`, `Xd Left`), `Paid`/`Due`/`Overdue` status pill, and name/phone search filter. Note: There is no filter dropdown by status/expiry window (only text search). |
| **Single-Click WhatsApp Renewal Reminder** | **[Fully Live + DB Synced]** | `"Remind"` button per member row calls `POST /api/whatsapp/send-reminder` (requires `ironcore_admin_token`, validates phone, sends personalized Hinglish renewal message via Meta Graph API `v20.0`). On Meta Sandbox `#131030` error or network failure, automatically opens `https://wa.me/...` pre-filled WhatsApp Web tab. A direct `"WA"` link button is also present on every row. |
| **Bulk WhatsApp Reminder Dispatch** | **[Fully Live + DB Synced]** | `"⚡ Remind All Due (N)"` button on `/admin` iterates sequentially (600ms delay) through all members with `status === "Due" || status === "Overdue"`, dispatching via `/api/whatsapp/send-reminder` with live `Reminding (i/total)` progress indicator and WhatsApp Web fallback for the first failed item. |
| **Automated Scheduled Pre-Expiry Reminders** | **[Not Implemented]** | No cron job, Vercel Cron configuration, or automated background scheduler exists to send reminders X days before `dueDate` without manual admin clicks. |

---

## 5. Trainer Capabilities

| Capability | Status | Implementation Details |
|---|---|---|
| **Dedicated Trainer Role / View / Portal** | **[Not Implemented]** | No `/trainer` routes, trainer authentication, or staff accounts exist. |
| **Assigned Members List & Client Progress Tracking** | **[Not Implemented]** | Members are not assigned to trainers; `/admin` cannot inspect a member's workout logs, weight history, or biometrics (`age`, `heightCm`, `fitnessGoal` are not rendered in `/admin`). |
| **Workout & Diet Plan Creation / Sharing** | **[Not Implemented]** | No workout routine builder or diet plan assignment tool exists. (`/admin/chat` offers simulated local-only quick text chips for Diet Follow-up and Workout Check-in.) |

---

## 6. Owner / Admin Analytics & Retention

| Capability | Status | Implementation Details |
|---|---|---|
| **Revenue & Collection Reporting** | **[UI / Local-Only]** / Partial **[Fully Live + DB Synced]** | `/admin` displays total cumulative revenue across `payments` (`totalOnlineRevenue`) and a full collections table linking each Payment ID to `dashboard.razorpay.com`.<br>*Gaps*: The KPI card is labeled `"Razorpay Revenue"` even though it sums **both** Razorpay online and Cash/Desk transactions; there is **no** Daily/Monthly breakdown, **no** Cash vs UPI/Online split card, and **no** pending/overdue rupee fees total. |
| **Dashboard KPI Offsets** | **[UI / Local-Only]** | `Active Members` renders `145 + members.length` and `Smart Pass Ratio` renders `smartCount + 65` using hardcoded baseline offsets rather than pure DB counts. |
| **Attendance Charts & Analytics Trends** | **[Not Implemented]** | No charts, graphs, or time-series retention/revenue/attendance visualizations exist anywhere in `/admin`. |
| **Churn & Inactive ("Missing/Absent") Member Detection** | **[Not Implemented]** | No `last_visit_date` column, check-in log table, "absent for X+ days" filter, or automated re-engagement trigger exists. |
| **Member CRUD (Create, Read, Update, Delete)** | **[Fully Live + DB Synced]** | `/admin` provides `+ Add Member` modal, `✏️` Edit modal (Name, Phone, Plan, Status, Due Date, Streak), and `🗑️` Delete with confirmation dialog. All actions persist to `localStorage["ironcore_members_db"]` and sync via `/api/members` -> Supabase `members` table. |
| **Dynamic Monthly Streak Cup Leaderboard** | **[Fully Live + DB Synced]** | Both `/admin` and `/portal` compute the Top 3 members dynamically by sorting the synced members roster on `streakDays` descending (with `YOU` highlight badge on `/portal`). |
| **CSV / Spreadsheet Exports** | **[Fully Live + DB Synced]** | `/admin` provides `"Export Roster CSV"` (Members tab) and `"Export Revenue CSV"` (Payments tab), generating client-side UTF-8 BOM `.csv` downloads from synced state with Excel-safe phone formatting (`'+91...`). |
| **Two-Way WhatsApp Live CRM Chat (`/admin/chat`)** | **[UI / Local-Only]** | Split-pane inbox UI with search, unread badges, 24h Meta window timer UI, quick templates, and read-receipt animation. Messages persist **only** in `localStorage["ironcore_crm_chat_roster"]` and are **never** sent via `/api/whatsapp/*` (though a `"Direct WhatsApp Web"` external link is provided). |
| **Multi-Branch / Multi-Tenant & Multi-Language (i18n)** | **[Not Implemented]** | Single-gym static config (`src/gymConfig.ts`) and unlocalized English/Hinglish copy throughout. |

---

## 7. Integrations, Database & Technical Stack

### 7.1 Technical Stack (`client-portal/package.json`)
- **Framework:** Next.js `16.4.3` (App Router, `cacheComponents: true`, `partialPrefetching: true`) + React `19.3.0` + TypeScript `5.x`
- **Styling & Icons:** Tailwind CSS `4.x` (`@tailwindcss/turbopack`), `lucide-react` `1.66.0`
- **Payments SDK:** `razorpay` `2.9.8` (Node server SDK) + Checkout.js v1 script
- **Database SDK:** `@supabase/supabase-js` `2.119.0`
- **Deployment Target:** Vercel (stateless serverless API routes + Edge middleware)

### 7.2 Database Schema (`supabase/schema.sql`) vs. Actual Codebase Wiring

| Table in `supabase/schema.sql` | Columns Defined | Runtime Wiring Status |
|---|---|---|
| `public.members` | `id`, `name`, `phone` (UNIQUE), `plan`, `due_date`, `streak_days`, `status` (`Paid`/`Due`/`Overdue`), `age`, `height_cm`, `target_weight_kg`, `fitness_goal`, `emergency_contact`, `created_at`, `updated_at` | **[Fully Live + DB Synced]** via `src/lib/db.ts` (`getMembersFromDb`, `saveMemberToDb`, `deleteMemberFromDb`) and `/api/members`, `/api/payment/record`, `/api/payment/webhook`. Falls back to in-memory `globalMembersStore` if Supabase env vars are missing or table returns empty/error. |
| `public.payments` | `id`, `payment_id` (UNIQUE), `order_id`, `amount`, `plan_name`, `member_phone`, `member_name`, `date`, `time`, `status`, `created_at` | **[Fully Live + DB Synced]** via `src/lib/db.ts` (`getPaymentsFromDb`, `savePaymentToDb`) and `/api/payment/transactions`, `/api/payment/record`, `/api/payment/webhook`. Falls back to in-memory `globalPayments` (`src/lib/payment-store.ts`). |
| `public.workouts` | `id`, `member_phone`, `date`, `exercise_name`, `muscle_group`, `sets` (JSONB), `total_volume_kg`, `created_at` | **[Not Implemented]** in runtime code (`src/lib/db.ts` has zero queries for `workouts`; `/portal/history` uses `localStorage["ironcore_workout_history"]` only). |

**Environment Configuration Note (`.env.local` Audit):**
- Currently configured variable names in `client-portal/.env.local`: `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SESSION_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`.
- `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are **not** present in `.env.local` right now, meaning local execution runs on server in-memory + `localStorage` fallbacks unless configured in Vercel environment variables.
- **Sibling Workspace Legacy Assets:** Parent directories `whatsapp-bot/server.js` (Express + Puppeteer `whatsapp-web.js` server on port `5000`) and `workout-engine/` are standalone/legacy artifacts not imported by the Next.js runtime (except `/api/media/[type]/[filename]` optionally checking `../workout-engine/catalogue/media` before redirecting to `cdn.jsdelivr.net`).

### 7.3 External Integrations & UI Responsiveness
- **Meta WhatsApp Cloud API (`v20.0`):** Active for Member OTP login (`/api/auth/send-otp`), post-payment welcome confirmation (`src/lib/whatsapp.ts`), and Admin renewal reminders (`/api/whatsapp/send-reminder`). Gracefully degrades to `wa.me` WhatsApp Web URLs on sandbox error `#131030` or network errors in Admin CRM.
- **Razorpay Gateway & Webhooks:** Live order creation (`/api/payment/create-order`), client-side checkout (`RazorpayPaymentBtn.tsx`), and HMAC-SHA256 verified webhooks (`/api/payment/webhook`).
- **Mobile Responsiveness:** Implemented across landing, login, admin tables (`overflow-x-auto`), and `/portal/*` via `src/app/portal/layout.tsx` (desktop pill nav + fixed mobile bottom tab bar on `<md` viewports).
