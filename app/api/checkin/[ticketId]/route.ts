import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest, { params }: { params: Promise<{ ticketId: string }> }) {
  await params;
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { event_id, qr_token } = body;

  if (!event_id || !qr_token) {
    return NextResponse.json({ error: "Missing event_id or qr_token" }, { status: 400 });
  }

  // Get the event's organization_id first
  const { data: event } = await supabase
    .from("events")
    .select("organization_id")
    .eq("id", event_id)
    .single();

  if (!event) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  // Verify the user belongs to THIS event's organization (any role)
  const { data: membership } = await supabase
    .from("organization_members")
    .select("role")
    .eq("user_id", user.id)
    .eq("organization_id", event.organization_id)
    .single();

  if (!membership) {
    return NextResponse.json({ error: "Not authorized to check in attendees" }, { status: 403 });
  }

  const { data: result, error } = await supabase.rpc("checkin_ticket", {
    p_qr_token: qr_token,
    p_event_id: event_id,
    p_staff_id: user.id,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(result);
}
