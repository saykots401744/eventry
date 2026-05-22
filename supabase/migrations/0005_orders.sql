-- Migration 0005: Orders
-- Separates financial transactions (orders) from individual tickets
-- One order → many tickets

CREATE TABLE public.orders (
  id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id                    UUID NOT NULL REFERENCES events(id),
  user_id                     UUID NOT NULL REFERENCES profiles(id),
  promo_code_id               UUID,  -- FK added after promo_codes table exists (migration 0007)
  status                      TEXT NOT NULL DEFAULT 'pending'
                                CHECK (status IN ('pending', 'awaiting_payment', 'completed', 'cancelled', 'refunded', 'partially_refunded')),
  subtotal_cents              INTEGER NOT NULL DEFAULT 0 CHECK (subtotal_cents >= 0),
  discount_cents              INTEGER NOT NULL DEFAULT 0 CHECK (discount_cents >= 0),
  platform_fee_cents          INTEGER NOT NULL DEFAULT 0 CHECK (platform_fee_cents >= 0),
  stripe_fee_cents            INTEGER NOT NULL DEFAULT 0 CHECK (stripe_fee_cents >= 0),
  total_cents                 INTEGER NOT NULL DEFAULT 0 CHECK (total_cents >= 0),
  currency                    TEXT NOT NULL DEFAULT 'usd',
  stripe_payment_intent_id    TEXT UNIQUE,
  stripe_checkout_session_id  TEXT UNIQUE,
  stripe_transfer_id          TEXT,
  metadata                    JSONB DEFAULT '{}',
  expires_at                  TIMESTAMPTZ,
  completed_at                TIMESTAMPTZ,
  created_at                  TIMESTAMPTZ DEFAULT now(),
  updated_at                  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_orders_event   ON orders(event_id);
CREATE INDEX idx_orders_user    ON orders(user_id);
CREATE INDEX idx_orders_status  ON orders(status);
CREATE INDEX idx_orders_pi      ON orders(stripe_payment_intent_id) WHERE stripe_payment_intent_id IS NOT NULL;
CREATE INDEX idx_orders_cs      ON orders(stripe_checkout_session_id) WHERE stripe_checkout_session_id IS NOT NULL;
-- Critical: finding expired pending orders (scanned every 5 min by Edge Function)
CREATE INDEX idx_orders_expires ON orders(expires_at) WHERE status = 'awaiting_payment';

CREATE TRIGGER orders_updated_at
  BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Order items (line items: which tier, how many)
CREATE TABLE public.order_items (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id        UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  ticket_tier_id  UUID NOT NULL REFERENCES ticket_tiers(id),
  quantity        INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  created_at      TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_order_items_order ON order_items(order_id);
CREATE INDEX idx_order_items_tier  ON order_items(ticket_tier_id);

ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- RLS: Orders
-- ============================================================

CREATE POLICY "orders_select_own" ON orders FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "orders_select_org" ON orders FOR SELECT
  USING (can_manage_event(event_id));

CREATE POLICY "orders_select_admin" ON orders FOR SELECT
  USING (is_super_admin());

-- Only authenticated users can insert (checkout API validates further)
CREATE POLICY "orders_insert_auth" ON orders FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can only update their own pending orders (status changes handled by webhooks via service role)
CREATE POLICY "orders_update_own" ON orders FOR UPDATE
  USING (user_id = auth.uid() AND status IN ('pending'));

-- ============================================================
-- RLS: Order Items
-- ============================================================

CREATE POLICY "order_items_select_own" ON order_items FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM orders WHERE id = order_id AND user_id = auth.uid())
  );

CREATE POLICY "order_items_select_org" ON order_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM orders o WHERE o.id = order_id AND can_manage_event(o.event_id)
    )
  );

CREATE POLICY "order_items_insert_auth" ON order_items FOR INSERT
  WITH CHECK (
    EXISTS (SELECT 1 FROM orders WHERE id = order_id AND user_id = auth.uid())
  );

-- ============================================================
-- RPC: Confirm ticket reservation after successful Stripe payment
-- Called from the Stripe webhook handler (service role)
-- ============================================================
CREATE OR REPLACE FUNCTION public.confirm_ticket_reservation(
  p_order_id     UUID,
  p_stripe_pi_id TEXT,
  p_stripe_cs_id TEXT DEFAULT NULL
)
RETURNS VOID AS $$
BEGIN
  -- Move quantity_reserved → quantity_sold for all tiers in this order
  UPDATE ticket_tiers tt
  SET
    quantity_sold     = quantity_sold + oi.quantity,
    quantity_reserved = GREATEST(0, quantity_reserved - oi.quantity)
  FROM order_items oi
  WHERE oi.ticket_tier_id = tt.id
    AND oi.order_id = p_order_id;

  -- Mark order as completed
  UPDATE orders
  SET
    status                     = 'completed',
    stripe_payment_intent_id   = p_stripe_pi_id,
    stripe_checkout_session_id = COALESCE(p_stripe_cs_id, stripe_checkout_session_id),
    completed_at               = now()
  WHERE id = p_order_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
