-- Migration 0004: Ticket tiers and availability view

CREATE TABLE public.ticket_tiers (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id          UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name              TEXT NOT NULL,
  description       TEXT,
  price             INTEGER NOT NULL DEFAULT 0 CHECK (price >= 0),
  currency          TEXT NOT NULL DEFAULT 'usd',
  quantity_total    INTEGER CHECK (quantity_total > 0),
  quantity_sold     INTEGER NOT NULL DEFAULT 0 CHECK (quantity_sold >= 0),
  quantity_reserved INTEGER NOT NULL DEFAULT 0 CHECK (quantity_reserved >= 0),
  max_per_order     INTEGER NOT NULL DEFAULT 10 CHECK (max_per_order > 0),
  min_per_order     INTEGER NOT NULL DEFAULT 1 CHECK (min_per_order > 0),
  sales_start_at    TIMESTAMPTZ,
  sales_end_at      TIMESTAMPTZ,
  is_visible        BOOLEAN NOT NULL DEFAULT true,
  is_transferable   BOOLEAN NOT NULL DEFAULT true,
  perks             TEXT[],
  sort_order        INTEGER NOT NULL DEFAULT 0,
  stripe_price_id   TEXT,
  created_at        TIMESTAMPTZ DEFAULT now(),
  updated_at        TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_ticket_tiers_event ON ticket_tiers(event_id);

CREATE TRIGGER ticket_tiers_updated_at
  BEFORE UPDATE ON ticket_tiers
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

ALTER TABLE ticket_tiers ENABLE ROW LEVEL SECURITY;

-- Computed availability view used by the frontend
CREATE OR REPLACE VIEW public.ticket_tier_availability AS
SELECT
  t.id,
  t.event_id,
  t.name,
  t.description,
  t.price,
  t.currency,
  t.quantity_total,
  t.quantity_sold,
  t.quantity_reserved,
  t.max_per_order,
  t.min_per_order,
  t.is_visible,
  t.is_transferable,
  t.perks,
  t.sort_order,
  t.sales_start_at,
  t.sales_end_at,
  CASE
    WHEN t.quantity_total IS NULL THEN NULL
    ELSE GREATEST(0, t.quantity_total - t.quantity_sold - t.quantity_reserved)
  END AS quantity_available,
  CASE
    WHEN t.quantity_total IS NULL THEN 'available'
    WHEN GREATEST(0, t.quantity_total - t.quantity_sold - t.quantity_reserved) = 0 THEN 'sold_out'
    WHEN GREATEST(0, t.quantity_total - t.quantity_sold - t.quantity_reserved) <= 10 THEN 'low_stock'
    ELSE 'available'
  END AS availability_status
FROM ticket_tiers t;

-- ============================================================
-- RLS: Ticket Tiers
-- ============================================================

-- Anyone can read visible tiers for published events
CREATE POLICY "ticket_tiers_select_public" ON ticket_tiers FOR SELECT
  USING (
    is_visible = true
    AND EXISTS (
      SELECT 1 FROM events WHERE id = event_id AND status = 'published' AND deleted_at IS NULL
    )
  );

-- Org members see all tiers (incl. hidden)
CREATE POLICY "ticket_tiers_select_org" ON ticket_tiers FOR SELECT
  USING (can_manage_event(event_id));

CREATE POLICY "ticket_tiers_insert_org" ON ticket_tiers FOR INSERT
  WITH CHECK (can_manage_event(event_id));

CREATE POLICY "ticket_tiers_update_org" ON ticket_tiers FOR UPDATE
  USING (can_manage_event(event_id));

CREATE POLICY "ticket_tiers_delete_org" ON ticket_tiers FOR DELETE
  USING (can_manage_event(event_id));

-- ============================================================
-- RPC: Atomic ticket reservation (prevents overselling)
-- Called from /api/checkout/create-session before Stripe checkout
-- ============================================================
CREATE OR REPLACE FUNCTION public.reserve_tickets(
  p_tier_id  UUID,
  p_quantity INTEGER,
  p_order_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
  v_available INTEGER;
BEGIN
  -- Lock the row to prevent concurrent reservations
  SELECT
    CASE
      WHEN quantity_total IS NULL THEN p_quantity + 1  -- unlimited: always enough
      ELSE GREATEST(0, quantity_total - quantity_sold - quantity_reserved)
    END
  INTO v_available
  FROM ticket_tiers
  WHERE id = p_tier_id
  FOR UPDATE;

  IF v_available < p_quantity THEN
    RETURN false;
  END IF;

  UPDATE ticket_tiers
  SET quantity_reserved = quantity_reserved + p_quantity
  WHERE id = p_tier_id;

  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC: Release reservation (on checkout cancel or expiry)
CREATE OR REPLACE FUNCTION public.release_reservation(
  p_tier_id  UUID,
  p_quantity INTEGER
)
RETURNS VOID AS $$
BEGIN
  UPDATE ticket_tiers
  SET quantity_reserved = GREATEST(0, quantity_reserved - p_quantity)
  WHERE id = p_tier_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
