import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Scheduled nightly at 2am UTC
const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

Deno.serve(async () => {
  // Get all active events (published, not archived)
  const { data: events } = await supabase
    .from("events")
    .select("id")
    .in("status", ["published", "completed"])
    .is("deleted_at", null);

  if (!events || events.length === 0) {
    return new Response(JSON.stringify({ snapshotted: 0 }));
  }

  const today = new Date().toISOString().split("T")[0];
  let count = 0;

  for (const event of events) {
    await supabase.rpc("upsert_analytics_snapshot", {
      p_event_id: event.id,
      p_date: today,
    });
    count++;
  }

  console.log(`Generated analytics snapshots for ${count} events`);

  return new Response(JSON.stringify({ snapshotted: count }), {
    headers: { "Content-Type": "application/json" },
  });
});
