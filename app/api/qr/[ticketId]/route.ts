import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import QRCode from "qrcode";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ ticketId: string }> }) {
  const { ticketId } = await params;
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: ticket } = await supabase
    .from("tickets")
    .select("id, qr_token, user_id, event_id, status")
    .eq("id", ticketId)
    .single();

  if (!ticket) {
    return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
  }

  // Only ticket owner or org staff can get QR code
  if (ticket.user_id !== user.id) {
    const { data: member } = await supabase
      .from("organization_members")
      .select("role")
      .eq("user_id", user.id)
      .single();

    if (!member) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  if (ticket.status === "cancelled" || ticket.status === "refunded") {
    return NextResponse.json({ error: "Ticket is not valid" }, { status: 400 });
  }

  // Generate QR code PNG from the qr_token
  const qrBuffer = await QRCode.toBuffer(ticket.qr_token, {
    type: "png",
    width: 400,
    margin: 2,
    errorCorrectionLevel: "H",
  });

  return new NextResponse(new Uint8Array(qrBuffer), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
