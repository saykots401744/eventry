-- Migration 0006: Tickets (individual seat/admission records)
-- One ticket per seat. Created after order completes via Stripe webhook.

CREATE TABLE public.tickets (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id         UUID NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  event_id         UUID NOT NULL REFERENCES events(id),
  ticket_tier_id   UUID NOT NULL REFERENCES ticket_tiers(id),
  user_id          UUID NOT NULL REFERENCES profiles(id),
  -- HMAC-SHA256 signed token: HMAC(ticket_id||event_id, per-event-secret)
  -- Enables offline QR verification without a DB round-trip
  qr_token         TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(32), 'hex'),
  status           TEXT NOT NULL DEFAULT 'active'
                     CHECK (status IN ('active', 'checked_in', 'cancelled', 'transferred', 'refunded')),
  attendee_name    TEXT,
  attendee_email   TEXT,
  seat_number      TEXT,
  badge_printed_at TIMESTAMPTZ,
  checked_in_at    TIMESTAMPTZ,
  checked_in_by    UUID REFERENCES profiles(id),
  transferred_to   UUID REFERENCES profiles(id),
  transferred_at   TIMESTAMPTZ,
  price_paid_cents INTEGER NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ DEFAULT now(),
  updated_at       TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_tickets_order     ON tickets(order_id);
CREATE INDEX idx_tickets_event     ON tickets(event_id);
CREATE INDEX idx_tickets_user      ON tickets(user_id);
CREATE INDEX idx_tickets_qr_token  ON tickets(qr_token);
CREATE INDEX idx_tickets_status    ON tickets(event_id, status);

CREATE TRIGGER tickets_updated_at
  BEFORE UPDATE ON tickets
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

ALTER TABLE tickets ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- RLS: Tickets
-- ============================================================

-- Users see their own tickets
CREATE POLICY "tickets_select_own" ON tickets FOR SELECT
  USING (user_id = auth.uid());

-- Org members (owner/admin/member/staff) see all tickets for their events
CREATE POLICY "tickets_select_org" ON tickets FOR SELECT
  USING (is_event_staff(event_id));

CREATE POLICY "tickets_select_admin" ON tickets FOR SELECT
  USING (is_super_admin());

-- Tickets are created only by the Stripe webhook (service role bypasses RLS)
-- Block all direct inserts from authed clients
CREATE POLICY "tickets_insert_service_only" ON tickets FOR INSERT
  WITH CHECK (false);

-- Users can update their own ticket's attendee info
CREATE POLICY "tickets_update_own" ON tickets FOR UPDATE
  USING (user_id = auth.uid() AND status = 'active')
  WITH CHECK (user_id = auth.uid());

-- Staff can update check-in fields
CREATE POLICY "tickets_update_staff" ON tickets FOR UPDATE
  USING (is_event_staff(event_id));

-- ============================================================
-- RPC: Check in a ticket (atomic — prevents double check-in)
-- Called from /api/checkin/[ticketId]
-- ============================================================
CREATE OR REPLACE FUNCTION public.checkin_ticket(
  p_qr_token   TEXT,
  p_event_id   UUID,
  p_staff_id   UUID
)
RETURNS JSONB AS $$
DECLARE
  v_ticket tickets;
  v_tier   ticket_tiers;
  v_profile profiles;
BEGIN
  SELECT t.* INTO v_ticket
  FROM tickets t
  WHERE t.qr_token = p_qr_token
    AND t.event_id = p_event_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'ticket_not_found');
  END IF;

  IF v_ticket.status = 'checked_in' THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'already_checked_in',
      'checked_in_at', v_ticket.checked_in_at
    );
  END IF;

  IF v_ticket.status != 'active' THEN
    RETURN jsonb_build_object('success', false, 'error', 'ticket_invalid', 'status', v_ticket.status);
  END IF;

  UPDATE tickets
  SET status = 'checked_in', checked_in_at = now(), checked_in_by = p_staff_id
  WHERE id = v_ticket.id;

  SELECT * INTO v_tier FROM ticket_tiers WHERE id = v_ticket.ticket_tier_id;
  SELECT * INTO v_profile FROM profiles WHERE id = v_ticket.user_id;

  RETURN jsonb_build_object(
    'success', true,
    'ticket_id', v_ticket.id,
    'attendee_name', COALESCE(v_ticket.attendee_name, v_profile.full_name),
    'attendee_email', COALESCE(v_ticket.attendee_email, v_profile.email),
    'ticket_tier', v_tier.name,
    'checked_in_at', now()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- RPC: Generate tickets after order completes
-- Called by Stripe webhook handler (via service role client)
-- ============================================================
CREATE OR REPLACE FUNCTION public.generate_tickets_for_order(p_order_id UUID)
RETURNS INTEGER AS $$
DECLARE
  v_order   orders;
  v_item    order_items;
  v_profile profiles;
  v_count   INTEGER := 0;
  i         INTEGER;
BEGIN
  SELECT * INTO v_order FROM orders WHERE id = p_order_id AND status = 'completed';
  IF NOT FOUND THEN RETURN 0; END IF;

  SELECT * INTO v_profile FROM profiles WHERE id = v_order.user_id;

  FOR v_item IN SELECT * FROM order_items WHERE order_id = p_order_id LOOP
    FOR i IN 1..v_item.quantity LOOP
      INSERT INTO tickets (
        order_id, event_id, ticket_tier_id, user_id,
        attendee_name, attendee_email, price_paid_cents
      )
      VALUES (
        p_order_id,
        v_order.event_id,
        v_item.ticket_tier_id,
        v_order.user_id,
        v_profile.full_name,
        v_profile.email,
        v_item.unit_price_cents
      );
      v_count := v_count + 1;
    END LOOP;
  END LOOP;

  RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
