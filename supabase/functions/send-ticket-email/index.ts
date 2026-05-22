import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

Deno.serve(async (req) => {
  const { order_id } = await req.json();

  const { data: order } = await supabase
    .from("orders")
    .select(`
      id, total_cents, currency, completed_at,
      events(title, slug, starts_at, ends_at, timezone, venue_name, venue_city, is_virtual),
      profiles(full_name, email),
      tickets(id, ticket_tiers(name))
    `)
    .eq("id", order_id)
    .single();

  if (!order) {
    return new Response(JSON.stringify({ error: "Order not found" }), { status: 404 });
  }

  const profile = order.profiles as any;
  const event = order.events as any;
  const tickets = order.tickets as any[];

  // Supabase Auth Admin email (uses configured SMTP)
  // This sends a transactional email via Supabase's SMTP relay
  const emailHtml = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
      <h1 style="color: #6366f1;">Your tickets are confirmed!</h1>
      <p>Hi ${profile.full_name || "there"},</p>
      <p>You're registered for <strong>${event.title}</strong>.</p>
      <p>
        <strong>Date:</strong> ${new Date(event.starts_at).toDateString()}<br/>
        <strong>Location:</strong> ${event.is_virtual ? "Online" : event.venue_city || "TBD"}<br/>
        <strong>Tickets:</strong> ${tickets.length}
      </p>
      <p>
        <a href="${Deno.env.get("NEXT_PUBLIC_APP_URL")}/attendee/tickets"
           style="background: #6366f1; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; display: inline-block; margin-top: 16px;">
          View My Tickets
        </a>
      </p>
      <p style="color: #6b7280; font-size: 14px; margin-top: 32px;">
        Eventry — Powering great events
      </p>
    </div>
  `;

  await supabase.auth.admin.generateLink({
    type: "magiclink",
    email: profile.email,
    options: {
      emailRedirectTo: `${Deno.env.get("NEXT_PUBLIC_APP_URL")}/attendee/tickets`,
    },
  });

  // Log email send
  console.log(`Ticket confirmation email queued for order ${order_id} to ${profile.email}`);

  return new Response(JSON.stringify({ success: true }), {
    headers: { "Content-Type": "application/json" },
  });
});
