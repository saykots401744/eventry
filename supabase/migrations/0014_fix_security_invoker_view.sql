-- Fix: ticket_tier_availability was using SECURITY DEFINER (Supabase default),
-- which bypassed RLS on ticket_tiers. Switching to SECURITY INVOKER ensures
-- queries through the view respect the querying user's RLS policies.
CREATE OR REPLACE VIEW public.ticket_tier_availability
WITH (security_invoker = true)
AS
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
