# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Start Next.js dev server (PWA disabled in dev)
npm run build        # Production build
npm run lint         # ESLint via next lint
npm run type-check   # TypeScript check without emitting
```

**Supabase local dev:**
```bash
supabase start       # Start local Supabase stack (API on :54321, Studio on :54323)
supabase db reset    # Apply all migrations + seed.sql from scratch
supabase stop        # Stop local stack
```

## Architecture

**Stack:** Next.js 14 App Router · TypeScript · Supabase (auth + Postgres + storage) · Tailwind CSS · Radix UI · TanStack Query · React Hook Form + Zod · PayPal Marketplace · PWA (`@ducanh2912/next-pwa`, disabled in dev)

### Route Groups

The `app/` directory uses Next.js route groups to enforce role-based layouts:

| Group | Path prefix | Auth requirement |
|---|---|---|
| `(public)` | `/`, `/events`, `/auth/*` | None |
| `(attendee)` | `/attendee/*` | `role = attendee` |
| `(organizer)` | `/organizer/*` | `role = organizer` |
| `(staff)` | `/staff/*` | `role = staff` |
| `(admin)` | `/admin/*` | `role = super_admin` |

Each group has its own `layout.tsx` that reads the user's `profile.role` from Supabase and redirects if the role doesn't match.

### Supabase Client Hierarchy

Three distinct clients — pick the right one for the context:

- **`lib/supabase/client.ts`** — browser client (singleton via `SupabaseProvider`/`useSupabase()`)
- **`lib/supabase/server.ts`** — RSC and API route client; reads/writes cookies for session refresh
- **`lib/supabase/admin.ts`** — service-role client (`SUPABASE_SERVICE_ROLE_KEY`); bypasses RLS; **only use in API routes or server-side code, never in browser**

**`lib/supabase/session.ts`** exports `getAuthUser()` wrapped in React `cache()` so multiple Server Components in the same render tree share one DB round trip.

### Middleware

`middleware.ts` runs on every non-static request. It calls `updateSession` (refreshes the Supabase session cookie), then redirects unauthenticated users to `/auth/login?redirect=<pathname>`. Public paths are listed in `PUBLIC_PATHS`.

### Data Model (`lib/supabase/types.ts`)

Core entities: `Profile` · `Organization` · `OrganizationMember` · `Event` · `TicketTier` · `Order` · `Ticket` · `Speaker` · `Track` · `Session` · `PromoCode` · `Announcement` · `Question` · `Poll` · `AnalyticsSnapshot`

Key enums:
- `UserRole`: `super_admin | organizer | attendee | staff`
- `OrgMemberRole`: `owner | admin | member | staff`
- `EventStatus`: `draft | published | cancelled | completed | archived`
- `TicketStatus`: `active | checked_in | cancelled | transferred | refunded`
- `OrderStatus`: `pending | awaiting_payment | completed | cancelled | refunded | partially_refunded`

Monetary values are stored as **integer cents** throughout (`price_paid_cents`, `total_cents`, etc.).

### Checkout / Payment Flow

`POST /api/checkout/create-order`:
1. Validates request with Zod, checks auth
2. Reads `ticket_tier_availability` DB view for stock/availability
3. Calls `validate_promo_code` RPC if a promo code is present
4. Inserts an `order` (status `awaiting_payment`, 15-min expiry) and `order_items` via the admin client
5. Calls `reserve_tickets` RPC to atomically hold stock
6. Free events: calls `confirm_ticket_reservation` + `generate_tickets_for_order` RPCs and redirects
7. Paid events: creates a PayPal order and returns `{ paypalOrderId, dbOrderId }`

`POST /api/checkout/capture-order`: captures the PayPal payment and confirms the reservation.

`POST /api/webhooks/paypal`: verifies PayPal webhook signatures via `verifyPayPalWebhook`.

### PayPal Marketplace (`lib/paypal/server.ts`)

- Uses **PayPal sandbox** unless `NODE_ENV === "production"` and `PAYPAL_SANDBOX !== "true"`
- Supports marketplace split payments: platform fee deducted from organizer payout via `payment_instruction.platform_fees`
- Organizer onboarding via `createPartnerReferral` → `/api/paypal/connect/onboard`

### API Routes

| Route | Purpose |
|---|---|
| `/api/checkin/[ticketId]` | QR scan check-in; updates ticket status |
| `/api/qr/[ticketId]` | Generates QR code PNG for a ticket |
| `/api/calendar/[eventId]` | Returns iCal file |
| `/api/export/[eventId]` | CSV export of registrations |
| `/api/og/event` | Dynamic OG image via `@vercel/og` |
| `/api/push/subscribe` | Saves Web Push subscription |
| `/api/admin/applications/[id]` | Admin approves/rejects organizer applications |

### Required Environment Variables

```
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
NEXT_PUBLIC_APP_URL
PAYPAL_CLIENT_ID
PAYPAL_CLIENT_SECRET
PAYPAL_WEBHOOK_ID
PAYPAL_PARTNER_ATTRIBUTION_ID   # optional
PAYPAL_SANDBOX                  # set to "true" to force sandbox in production
NEXT_PUBLIC_VAPID_PUBLIC_KEY    # Web Push
VAPID_PRIVATE_KEY
VAPID_SUBJECT
```
