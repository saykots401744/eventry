# Eventry

A full-stack event management platform built with Next.js 15 and Supabase. Organizers can create and sell tickets to events; attendees can browse, register, and get QR-coded passes; staff can scan those passes at the door. Everything runs under a single deployment.

---

## Demo & Live Preview

You can try out the live application here: **[Live Website Link](https://eventry.saykot-aus.workers.dev/)**

To test the different role-based dashboards and features without creating a new account, you can use the following demo credentials:

| Role | Email | Password | What to test |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `refattahsin1@gmail.com` | `123qweasd` | Platform analytics, approving organizer applications, pinning featured events. |
| **Organizer** | `tahsinrefat2@gmail.com` | `123qweasd` | Creating events, ticket tiers, managing agendas, and viewing event revenue. |
| **Attendee** | `saykot-aus@gmail.com` | `123qweasd` | Browsing events, purchasing tickets, and viewing QR-coded passes. |

> 💡 **Note for Staff Role:** To test the **Staff** QR-scanning view, log in as the Organizer, navigate to your team management tab, and invite a new staff member or use an existing team member's account. 
>**PayPal API has not created. So, try to buy the FREE tickets.**

---

## What it does

**For attendees** — browse public events, buy tickets (free or paid via PayPal), receive QR-coded passes, manage upcoming events from a personal dashboard, and download iCal files.

**For organizers** — apply to become an organizer, then create events with multiple ticket tiers, promo codes, speaker lineups, and session agendas. The dashboard shows live registration counts, revenue totals, and a check-in feed. Organizer accounts support teams: owners can invite admins, members, and staff with distinct permissions.

**For staff** — a dedicated scanner view that reads attendee QR codes and marks tickets as checked in. Works on mobile.

**For platform admins** — review organizer applications, manage users and organizations, pin featured events on the landing page, and track platform-wide revenue through an analytics dashboard.

---

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15 (App Router, Turbopack) |
| Language | TypeScript |
| Database & Auth | Supabase (PostgreSQL + GoTrue) |
| Styling | Tailwind CSS v3 + shadcn/ui (Radix primitives) |
| Forms | React Hook Form + Zod |
| Payments | PayPal Marketplace (split payments) |
| Charts | Recharts |
| Maps | React Leaflet |
| Push notifications | Web Push (VAPID) |
| PWA | @ducanh2912/next-pwa |
| QR scanning | html5-qrcode |
| Deployment | Cloudflare Pages |

---

## Project structure

```
app/
├── (public)/          # Landing page, event listings, auth flows
├── (attendee)/        # Attendee dashboard, tickets, profile, apply-to-organizer
├── (organizer)/       # Event management, agenda, analytics, team, billing
├── (staff)/           # QR check-in scanner
├── (admin)/           # Platform admin: users, orgs, applications, featured events
└── api/               # Route handlers (checkout, check-in, QR, webhooks, etc.)

components/
├── ui/                # shadcn/ui base components
├── landing/           # Hero, features, event cards, CTA strip
├── organizer/         # Event forms, ticket tier builder, tab nav
├── admin/             # Admin-specific UI pieces
└── layout/            # Sidebar, nav, providers

lib/
├── supabase/          # client.ts · server.ts · admin.ts · session.ts · types.ts
├── paypal/            # PayPal server helpers (create order, capture, webhooks)
├── utils/             # Date formatting, currency, class helpers
└── validations/       # Zod schemas for forms and API inputs

supabase/
├── migrations/        # 14 ordered SQL migrations
└── seed.sql           # Dev seed data
```

The `app/` directory uses route groups to enforce role-based layouts. Each group (`(attendee)`, `(organizer)`, `(staff)`, `(admin)`) has a `layout.tsx` that reads the user's `profile.role` from Supabase and redirects if the role doesn't match — no middleware magic needed beyond session refresh.

---

## Supabase client hierarchy

Three clients exist for different contexts. Picking the wrong one is the most common source of subtle bugs, so it's worth being explicit:

- **`lib/supabase/client.ts`** — browser singleton. Uses the anon key; subject to Row Level Security. Use this in client components.
- **`lib/supabase/server.ts`** — RSC and API routes. Reads/writes cookies to keep the session fresh. Still subject to RLS.
- **`lib/supabase/admin.ts`** — service-role key; bypasses RLS entirely. **Never import this in client code.** Only used in API route handlers.

---

## Database schema

The schema lives across 14 migrations in `supabase/migrations/`. Core tables:

`profiles` → `organizations` → `organization_members`  
`events` → `ticket_tiers` → `orders` → `order_items` → `tickets`  
`sessions` → `speakers` → `tracks` (agenda)  
`promo_codes` · `announcements` · `questions` · `polls` · `analytics_snapshots`  
`organizer_applications` · `paypal_accounts`

Monetary values are stored as **integer cents** throughout (`price_cents`, `total_cents`). All PostgreSQL RLS helper functions (`is_super_admin()`, `is_org_member()`, `is_event_staff()`) are `SECURITY DEFINER` so they run as the function owner, not the calling user.

---

## Getting started

### Prerequisites

- Node.js 20+
- A Supabase project (or local Supabase CLI)
- A PayPal developer app (sandbox credentials are fine)

### 1. Clone and install

```bash
git clone <repo-url>
cd eventry
npm install
```

### 2. Environment variables

Create `.env.local` with the following:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

NEXT_PUBLIC_APP_URL=http://localhost:3000

PAYPAL_CLIENT_ID=
PAYPAL_CLIENT_SECRET=
PAYPAL_WEBHOOK_ID=
PAYPAL_SANDBOX=true

NEXT_PUBLIC_VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:you@example.com
```

For VAPID keys, generate them with:
```bash
npx web-push generate-vapid-keys
```

### 3. Database

Apply migrations against your Supabase project:

```bash
supabase link --project-ref <your-ref>
supabase db push
```

Or for local development:

```bash
supabase start      # starts local Postgres + API on :54321
supabase db reset   # applies all migrations + seed.sql
```

### 4. Run

```bash
npm run dev
```

The app will be at `http://localhost:3000`. PWA is disabled in development.

---

## User roles

| Role | How to get it | What they can do |
|---|---|---|
| `attendee` | Default on registration | Browse events, buy tickets, manage passes |
| `organizer` | Admin approves application | Create and manage events, invite team |
| `staff` | Organizer adds them to a team | Scan QR codes at check-in |
| `super_admin` | Set manually in DB | Full platform access |

To promote yourself to `super_admin` during development:

```sql
UPDATE profiles SET role = 'super_admin' WHERE email = 'you@example.com';
```

---

## API routes

| Method | Route | Description |
|---|---|---|
| `POST` | `/api/checkout/create-order` | Validate cart, reserve tickets, create PayPal order |
| `POST` | `/api/checkout/capture-order` | Capture PayPal payment, confirm reservation |
| `POST` | `/api/checkin/[ticketId]` | Validate and check in a ticket (staff only) |
| `GET` | `/api/qr/[ticketId]` | Generate QR code PNG for a ticket |
| `GET` | `/api/calendar/[eventId]` | Download iCal file for an event |
| `GET` | `/api/export/[eventId]` | CSV export of registrations (organizer only) |
| `GET` | `/api/og/event` | Dynamic Open Graph image |
| `POST` | `/api/push/subscribe` | Register a Web Push subscription |
| `POST` | `/api/webhooks/paypal` | Receive and verify PayPal webhook events |
| `GET` | `/api/admin/applications` | List all organizer applications (admin only) |
| `PATCH` | `/api/admin/applications/[id]` | Approve or reject an application |
| `PATCH` | `/api/admin/events/[eventId]/featured` | Toggle featured status on an event |
| `GET` | `/api/organizer/members/lookup` | Look up a user by email (for team invites) |
| `POST/DELETE` | `/api/organizer/members` | Add or remove a team member |
| `GET` | `/api/paypal/connect/onboard` | Start PayPal marketplace onboarding |

---

## Payment flow

Free events skip PayPal entirely — tickets are generated immediately on checkout. For paid events:

1. `POST /api/checkout/create-order` validates stock, applies any promo code, inserts an `order` (status `awaiting_payment`, 15-minute expiry), and calls the `reserve_tickets` RPC to atomically hold inventory.
2. The client renders the PayPal button with the returned `paypalOrderId`.
3. On PayPal approval, `POST /api/checkout/capture-order` captures the payment and calls `confirm_ticket_reservation` + `generate_tickets_for_order`.
4. `POST /api/webhooks/paypal` handles async events (disputes, refunds) with signature verification.

Split payments are done at the PayPal level via `payment_instruction.platform_fees` — the platform fee is deducted before the organizer receives their payout.

---

## Useful commands

```bash
npm run dev           # Development server (Turbopack)
npm run build         # Production build
npm run lint          # ESLint
npm run type-check    # TypeScript check (no emit)

supabase start        # Start local Supabase (API :54321, Studio :54323)
supabase db reset     # Re-apply all migrations + seed
supabase stop         # Stop local stack
```

---

## Known limitations

- PayPal Marketplace onboarding (connecting an organizer's payout account) requires a live PayPal business account. Sandbox mode works end-to-end for everything else.
- Web Push notifications only work on HTTPS. They're silently disabled on `http://localhost`.
- The PWA service worker is disabled in `next dev`. Run `npm run build && npm start` to test it locally.
- Email notifications are not yet implemented — approval/rejection decisions are reflected in the applicant's dashboard on next login.

---

## Deployment

The project is deployed on Cloudflare Pages. Point the build command to `npm run build` and set all environment variables in the Cloudflare Pages dashboard. The `NEXT_PUBLIC_APP_URL` should match your production domain for PayPal callbacks and Web Push to work correctly.
