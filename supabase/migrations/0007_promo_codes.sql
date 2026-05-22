-- Migration 0007: Promo codes and waitlist

CREATE TABLE public.promo_codes (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id            UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  code                TEXT NOT NULL,
  discount_type       TEXT NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
  discount_value      INTEGER NOT NULL CHECK (discount_value > 0),
  max_uses            INTEGER CHECK (max_uses > 0),
  uses_count          INTEGER NOT NULL DEFAULT 0,
  max_uses_per_user   INTEGER DEFAULT 1,
  applicable_tier_ids UUID[],         -- NULL = applies to all tiers
  valid_from          TIMESTAMPTZ,
  valid_until         TIMESTAMPTZ,
  minimum_order_cents INTEGER NOT NULL DEFAULT 0,
  created_at          TIMESTAMPTZ DEFAULT now(),
  UNIQUE(event_id, code)
);

CREATE INDEX idx_promo_codes_event ON promo_codes(event_id);

ALTER TABLE promo_codes ENABLE ROW LEVEL SECURITY;

-- Only org members can see/manage promo codes
CREATE POLICY "promo_codes_select_org" ON promo_codes FOR SELECT
  USING (can_manage_event(event_id));

CREATE POLICY "promo_codes_insert_org" ON promo_codes FOR INSERT
  WITH CHECK (can_manage_event(event_id));

CREATE POLICY "promo_codes_update_org" ON promo_codes FOR UPDATE
  USING (can_manage_event(event_id));

CREATE POLICY "promo_codes_delete_org" ON promo_codes FOR DELETE
  USING (can_manage_event(event_id));

-- Add FK from orders.promo_code_id now that promo_codes table exists
ALTER TABLE orders ADD CONSTRAINT orders_promo_code_fk
  FOREIGN KEY (promo_code_id) REFERENCES promo_codes(id) ON DELETE SET NULL;

-- ============================================================
-- RPC: Validate and apply promo code
-- ============================================================
CREATE OR REPLACE FUNCTION public.validate_promo_code(
  p_code          TEXT,
  p_event_id      UUID,
  p_user_id       UUID,
  p_subtotal_cents INTEGER
)
RETURNS JSONB AS $$
DECLARE
  v_promo promo_codes;
  v_uses_by_user INTEGER;
  v_discount INTEGER;
BEGIN
  SELECT * INTO v_promo
  FROM promo_codes
  WHERE event_id = p_event_id
    AND UPPER(code) = UPPER(p_code);

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Code not found');
  END IF;

  IF v_promo.max_uses IS NOT NULL AND v_promo.uses_count >= v_promo.max_uses THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Code has reached maximum uses');
  END IF;

  IF v_promo.valid_from IS NOT NULL AND now() < v_promo.valid_from THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Code is not yet active');
  END IF;

  IF v_promo.valid_until IS NOT NULL AND now() > v_promo.valid_until THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Code has expired');
  END IF;

  IF p_subtotal_cents < v_promo.minimum_order_cents THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Order does not meet minimum amount');
  END IF;

  IF v_promo.max_uses_per_user IS NOT NULL THEN
    SELECT COUNT(*) INTO v_uses_by_user
    FROM orders
    WHERE promo_code_id = v_promo.id AND user_id = p_user_id AND status = 'completed';

    IF v_uses_by_user >= v_promo.max_uses_per_user THEN
      RETURN jsonb_build_object('valid', false, 'error', 'You have already used this code');
    END IF;
  END IF;

  -- Calculate discount
  IF v_promo.discount_type = 'percent' THEN
    v_discount := ROUND(p_subtotal_cents * v_promo.discount_value / 100.0);
  ELSE
    v_discount := LEAST(v_promo.discount_value, p_subtotal_cents);
  END IF;

  RETURN jsonb_build_object(
    'valid', true,
    'promo_code_id', v_promo.id,
    'discount_cents', v_discount,
    'discount_type', v_promo.discount_type,
    'discount_value', v_promo.discount_value
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ============================================================
-- Waitlist
-- ============================================================
CREATE TABLE public.waitlist (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id        UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  ticket_tier_id  UUID REFERENCES ticket_tiers(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES profiles(id),
  email           TEXT NOT NULL,
  position        INTEGER NOT NULL,
  status          TEXT NOT NULL DEFAULT 'waiting'
                    CHECK (status IN ('waiting', 'notified', 'registered', 'expired')),
  notified_at     TIMESTAMPTZ,
  expires_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ DEFAULT now(),
  UNIQUE(event_id, user_id)
);

CREATE INDEX idx_waitlist_event    ON waitlist(event_id, position) WHERE status = 'waiting';
CREATE INDEX idx_waitlist_user     ON waitlist(user_id);

ALTER TABLE waitlist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "waitlist_select_own" ON waitlist FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "waitlist_select_org" ON waitlist FOR SELECT
  USING (can_manage_event(event_id));

CREATE POLICY "waitlist_insert_auth" ON waitlist FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "waitlist_update_own" ON waitlist FOR UPDATE
  USING (user_id = auth.uid());
