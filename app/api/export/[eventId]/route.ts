import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/session";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const user = await getAuthUser();
  const supabase = createClient();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: event } = await supabase
    .from("events")
    .select("title, organization_id")
    .eq("id", eventId)
    .single();

  if (!event) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { data: membership } = await supabase
    .from("organization_members")
    .select("role")
    .eq("organization_id", event.organization_id)
    .eq("user_id", user.id)
    .single();

  if (!membership || !["owner", "admin", "member"].includes(membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data: tickets } = await supabase
    .from("tickets")
    .select(`
      id, status, attendee_name, attendee_email, price_paid_cents, seat_number,
      checked_in_at, badge_printed_at, created_at,
      ticket_tiers(name),
      profiles!tickets_user_id_fkey(full_name, email)
    `)
    .eq("event_id", eventId)
    .order("created_at", { ascending: false });

  const headers = [
    "Ticket ID",
    "Name",
    "Email",
    "Ticket Type",
    "Status",
    "Amount Paid",
    "Seat",
    "Checked In At",
    "Registered At",
  ];

  const rows = (tickets || []).map((t: any) => [
    t.id,
    t.attendee_name || t.profiles?.full_name || "",
    t.attendee_email || t.profiles?.email || "",
    t.ticket_tiers?.name || "",
    t.status,
    t.price_paid_cents === 0 ? "Free" : `$${(t.price_paid_cents / 100).toFixed(2)}`,
    t.seat_number || "",
    t.checked_in_at ? new Date(t.checked_in_at).toISOString() : "",
    new Date(t.created_at).toISOString(),
  ]);

  const csv = [headers, ...rows]
    .map((row) => row.map((cell: any) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\n");

  const filename = `${event.title.replace(/[^a-z0-9]/gi, "_")}_registrations.csv`;

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
