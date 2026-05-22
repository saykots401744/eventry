import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Scheduled every 5 minutes via Supabase Edge Function cron
// supabase/functions/release-expired-orders/config.toml sets the schedule

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

Deno.serve(async () => {
  // Find expired pending orders
  const { data: expiredOrders } = await supabase
    .from("orders")
    .select("id")
    .eq("status", "awaiting_payment")
    .lt("expires_at", new Date().toISOString());

  if (!expiredOrders || expiredOrders.length === 0) {
    return new Response(JSON.stringify({ released: 0 }));
  }

  let released = 0;

  for (const order of expiredOrders) {
    // Get order items to release reservations
    const { data: items } = await supabase
      .from("order_items")
      .select("ticket_tier_id, quantity")
      .eq("order_id", order.id);

    if (items) {
      for (const item of items) {
        await supabase.rpc("release_reservation", {
          p_tier_id: item.ticket_tier_id,
          p_quantity: item.quantity,
        });
      }
    }

    // Cancel the order
    await supabase
      .from("orders")
      .update({ status: "cancelled" })
      .eq("id", order.id)
      .eq("status", "awaiting_payment");

    released++;
  }

  console.log(`Released ${released} expired order reservations`);

  return new Response(JSON.stringify({ released }), {
    headers: { "Content-Type": "application/json" },
  });
});
