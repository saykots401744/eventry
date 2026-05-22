-- Migration 0011: Replace Stripe with PayPal

-- Organizations: rename Stripe columns to PayPal equivalents
ALTER TABLE organizations RENAME COLUMN stripe_account_id TO paypal_merchant_id;
ALTER TABLE organizations RENAME COLUMN stripe_account_status TO paypal_account_status;
ALTER TABLE organizations RENAME COLUMN stripe_charges_enabled TO paypal_charges_enabled;
ALTER TABLE organizations RENAME COLUMN stripe_payouts_enabled TO paypal_payouts_enabled;

ALTER TABLE organizations DROP CONSTRAINT IF EXISTS organizations_stripe_account_status_check;
ALTER TABLE organizations ADD CONSTRAINT organizations_paypal_account_status_check
  CHECK (paypal_account_status IN ('pending', 'active', 'restricted', 'rejected'));

-- ticket_tiers: drop stripe_price_id (no PayPal equivalent needed)
ALTER TABLE ticket_tiers DROP COLUMN IF EXISTS stripe_price_id;

-- orders: rename Stripe columns to PayPal equivalents
ALTER TABLE orders RENAME COLUMN stripe_payment_intent_id TO paypal_order_id;
ALTER TABLE orders RENAME COLUMN stripe_checkout_session_id TO paypal_capture_id;
ALTER TABLE orders RENAME COLUMN stripe_transfer_id TO paypal_transfer_id;
ALTER TABLE orders RENAME COLUMN stripe_fee_cents TO payment_fee_cents;

ALTER INDEX IF EXISTS idx_orders_pi RENAME TO idx_orders_paypal_order;
ALTER INDEX IF EXISTS idx_orders_cs RENAME TO idx_orders_paypal_capture;

-- refunds: rename stripe_refund_id to paypal_refund_id
ALTER TABLE refunds RENAME COLUMN stripe_refund_id TO paypal_refund_id;

-- rename webhook idempotency table
ALTER TABLE stripe_webhook_events RENAME TO payment_webhook_events;
ALTER INDEX IF EXISTS idx_stripe_events_type RENAME TO idx_payment_events_type;

-- DROP old function (parameter names changed; must drop before replacing)
DROP FUNCTION IF EXISTS public.confirm_ticket_reservation(UUID, TEXT, TEXT);

CREATE FUNCTION public.confirm_ticket_reservation(
  p_order_id          UUID,
  p_paypal_order_id   TEXT,
  p_paypal_capture_id TEXT DEFAULT NULL
)
RETURNS VOID AS $$
BEGIN
  UPDATE ticket_tiers tt
  SET
    quantity_sold     = quantity_sold + oi.quantity,
    quantity_reserved = GREATEST(0, quantity_reserved - oi.quantity)
  FROM order_items oi
  WHERE oi.ticket_tier_id = tt.id
    AND oi.order_id = p_order_id;

  UPDATE orders
  SET
    status            = 'completed',
    paypal_order_id   = p_paypal_order_id,
    paypal_capture_id = COALESCE(p_paypal_capture_id, paypal_capture_id),
    completed_at      = now()
  WHERE id = p_order_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
