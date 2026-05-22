-- Migration 0010: Analytics snapshots, Stripe webhook idempotency,
--                 push subscriptions, Zapier webhooks, refunds

-- Daily analytics snapshots (aggregated nightly by Edge Function)
CREATE TABLE public.analytics_snapshots (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id              UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  snapshot_date         DATE NOT NULL,
  tickets_sold          INTEGER NOT NULL DEFAULT 0,
  tickets_checked_in    INTEGER NOT NULL DEFAULT 0,
  gross_revenue_cents   BIGINT NOT NULL DEFAULT 0,
  net_revenue_cents     BIGINT NOT NULL DEFAULT 0,
  page_views            INTEGER NOT NULL DEFAULT 0,
  registrations_by_tier JSONB NOT NULL DEFAULT '{}',
  created_at            TIMESTAMPTZ DEFAULT now(),
  UNIQUE(event_id, snapshot_date)
);

CREATE INDEX idx_analytics_event ON analytics_snapshots(event_id, snapshot_date DESC);
ALTER TABLE analytics_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "analytics_select_org" ON analytics_snapshots FOR SELECT
  USING (can_manage_event(event_id));

-- ============================================================
-- Stripe webhook idempotency table
-- Prevents duplicate processing of the same Stripe event
-- ============================================================
CREATE TABLE public.stripe_webhook_events (
  id            TEXT PRIMARY KEY,   -- Stripe event ID (evt_xxx)
  type          TEXT NOT NULL,
  processed_at  TIMESTAMPTZ DEFAULT now(),
  payload       JSONB,
  error         TEXT
);

CREATE INDEX idx_stripe_events_type ON stripe_webhook_events(type);

-- No RLS — accessed via service role only

-- Refunds tracking
CREATE TABLE public.refunds (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id          UUID NOT NULL REFERENCES orders(id),
  ticket_id         UUID REFERENCES tickets(id),
  stripe_refund_id  TEXT UNIQUE NOT NULL,
  amount_cents      INTEGER NOT NULL,
  reason            TEXT,
  status            TEXT NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending', 'succeeded', 'failed')),
  created_at        TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_refunds_order ON refunds(order_id);
ALTER TABLE refunds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "refunds_select_own" ON refunds FOR SELECT
  USING (EXISTS (SELECT 1 FROM orders WHERE id = order_id AND user_id = auth.uid()));

CREATE POLICY "refunds_select_org" ON refunds FOR SELECT
  USING (EXISTS (SELECT 1 FROM orders o WHERE o.id = order_id AND can_manage_event(o.event_id)));

-- ============================================================
-- PWA Push subscriptions
-- ============================================================
CREATE TABLE public.push_subscriptions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  endpoint    TEXT NOT NULL UNIQUE,
  p256dh      TEXT NOT NULL,
  auth        TEXT NOT NULL,
  user_agent  TEXT,
  created_at  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_push_subs_user ON push_subscriptions(user_id);
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "push_subs_own" ON push_subscriptions FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ============================================================
-- Zapier REST Hooks (outbound webhooks)
-- ============================================================
CREATE TABLE public.zapier_subscriptions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  target_url  TEXT NOT NULL,
  event_type  TEXT NOT NULL,  -- 'registration.completed', 'checkin.completed', etc.
  secret      TEXT NOT NULL DEFAULT encode(gen_random_bytes(32), 'hex'),
  created_at  TIMESTAMPTZ DEFAULT now(),
  UNIQUE(org_id, event_type, target_url)
);

CREATE INDEX idx_zapier_subs_org ON zapier_subscriptions(org_id);
ALTER TABLE zapier_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "zapier_subs_org" ON zapier_subscriptions FOR ALL
  USING (get_user_org_role(org_id) IN ('owner', 'admin'));

-- Webhook delivery log (for retry tracking)
CREATE TABLE public.webhook_deliveries (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id   UUID NOT NULL REFERENCES zapier_subscriptions(id) ON DELETE CASCADE,
  payload           JSONB NOT NULL,
  status            TEXT NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending', 'delivered', 'failed')),
  attempts          INTEGER NOT NULL DEFAULT 0,
  last_attempted_at TIMESTAMPTZ,
  delivered_at      TIMESTAMPTZ,
  error             TEXT,
  created_at        TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_webhook_deliveries_sub    ON webhook_deliveries(subscription_id);
CREATE INDEX idx_webhook_deliveries_status ON webhook_deliveries(status, created_at) WHERE status = 'pending';

-- ============================================================
-- RPC: Nightly analytics snapshot upsert
-- ============================================================
CREATE OR REPLACE FUNCTION public.upsert_analytics_snapshot(
  p_event_id UUID,
  p_date     DATE DEFAULT CURRENT_DATE
)
RETURNS VOID AS $$
BEGIN
  INSERT INTO analytics_snapshots (
    event_id,
    snapshot_date,
    tickets_sold,
    tickets_checked_in,
    gross_revenue_cents,
    net_revenue_cents,
    registrations_by_tier
  )
  SELECT
    p_event_id,
    p_date,
    COUNT(*) FILTER (WHERE t.status IN ('active', 'checked_in')),
    COUNT(*) FILTER (WHERE t.status = 'checked_in'),
    COALESCE(SUM(o.total_cents) FILTER (WHERE o.status = 'completed'), 0),
    COALESCE(SUM(o.total_cents - o.platform_fee_cents) FILTER (WHERE o.status = 'completed'), 0),
    COALESCE(
      jsonb_object_agg(tt.name, tier_counts.cnt) FILTER (WHERE tier_counts.cnt > 0),
      '{}'::jsonb
    )
  FROM tickets t
  JOIN orders o ON o.id = t.order_id
  JOIN ticket_tiers tt ON tt.id = t.ticket_tier_id
  LEFT JOIN (
    SELECT ticket_tier_id, COUNT(*) AS cnt
    FROM tickets
    WHERE event_id = p_event_id AND status IN ('active', 'checked_in')
    GROUP BY ticket_tier_id
  ) tier_counts ON tier_counts.ticket_tier_id = tt.id
  WHERE t.event_id = p_event_id
  ON CONFLICT (event_id, snapshot_date) DO UPDATE SET
    tickets_sold          = EXCLUDED.tickets_sold,
    tickets_checked_in    = EXCLUDED.tickets_checked_in,
    gross_revenue_cents   = EXCLUDED.gross_revenue_cents,
    net_revenue_cents     = EXCLUDED.net_revenue_cents,
    registrations_by_tier = EXCLUDED.registrations_by_tier;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
