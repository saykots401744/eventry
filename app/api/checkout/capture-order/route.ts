import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { capturePayPalOrder } from "@/lib/paypal/server";
import { z } from "zod";

const CaptureSchema = z.object({
  paypalOrderId: z.string().min(1),
  dbOrderId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body;
  try {
    body = CaptureSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { paypalOrderId, dbOrderId } = body;
  const admin = createAdminClient();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const { data: order } = await admin
    .from("orders")
    .select("id, status, events(slug)")
    .eq("id", dbOrderId)
    .eq("user_id", user.id)
    .single();

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const eventSlug = (order.events as any)?.slug;

  // Idempotent: already completed (e.g. webhook beat us here)
  if (order.status === "completed") {
    return NextResponse.json({
      url: `${appUrl}/events/${eventSlug}/register/confirmation?order_id=${dbOrderId}`,
    });
  }

  if (order.status !== "awaiting_payment") {
    return NextResponse.json({ error: "Order cannot be paid" }, { status: 400 });
  }

  const captureResult = await capturePayPalOrder(paypalOrderId);

  if (captureResult.status !== "COMPLETED") {
    return NextResponse.json({ error: "Payment was not completed" }, { status: 400 });
  }

  const captureId =
    captureResult.purchase_units?.[0]?.payments?.captures?.[0]?.id ?? null;

  await admin.rpc("confirm_ticket_reservation", {
    p_order_id: dbOrderId,
    p_paypal_order_id: paypalOrderId,
    p_paypal_capture_id: captureId,
  });

  await admin.rpc("generate_tickets_for_order", { p_order_id: dbOrderId });

  // Fire email + Zapier (non-blocking)
  admin.functions
    .invoke("send-ticket-email", { body: { order_id: dbOrderId } })
    .catch(() => {});

  const { data: orderData } = await admin
    .from("orders")
    .select("event_id, events(organization_id)")
    .eq("id", dbOrderId)
    .single();

  const orderEvent = orderData?.events as unknown as { organization_id: string } | null;
  if (orderEvent?.organization_id) {
    admin.functions
      .invoke("zapier-trigger", {
        body: {
          org_id: orderEvent.organization_id,
          event_type: "registration.completed",
          payload: { order_id: dbOrderId },
        },
      })
      .catch(() => {});
  }

  return NextResponse.json({
    url: `${appUrl}/events/${eventSlug}/register/confirmation?order_id=${dbOrderId}`,
  });
}
