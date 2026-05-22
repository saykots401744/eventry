import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyPayPalWebhook } from "@/lib/paypal/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const body = await request.text();

  const headerMap: Record<string, string> = {};
  [
    "paypal-auth-algo",
    "paypal-cert-url",
    "paypal-transmission-id",
    "paypal-transmission-sig",
    "paypal-transmission-time",
  ].forEach((h) => {
    const v = request.headers.get(h);
    if (v) headerMap[h] = v;
  });

  const isValid = await verifyPayPalWebhook(headerMap, body);
  if (!isValid) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  let event: any;
  try {
    event = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const supabase = createAdminClient();

  // Idempotency check
  const { error: idempotencyError } = await supabase
    .from("payment_webhook_events")
    .insert({ id: event.id, type: event.event_type, payload: event });

  if (idempotencyError?.code === "23505") {
    return NextResponse.json({ received: true });
  }

  try {
    switch (event.event_type) {
      case "PAYMENT.CAPTURE.COMPLETED": {
        const capture = event.resource;
        const dbOrderId = capture?.supplementary_data?.related_ids?.order_id
          ?? capture?.custom_id
          ?? null;

        if (!dbOrderId) break;

        // Idempotent: only act if still awaiting_payment
        const { data: order } = await supabase
          .from("orders")
          .select("id, status")
          .eq("id", dbOrderId)
          .single();

        if (!order || order.status !== "awaiting_payment") break;

        await supabase.rpc("confirm_ticket_reservation", {
          p_order_id: dbOrderId,
          p_paypal_order_id: capture.id,
          p_paypal_capture_id: capture.id,
        });

        await supabase.rpc("generate_tickets_for_order", { p_order_id: dbOrderId });

        supabase.functions
          .invoke("send-ticket-email", { body: { order_id: dbOrderId } })
          .catch(() => {});

        const { data: orderData } = await supabase
          .from("orders")
          .select("event_id, events(organization_id)")
          .eq("id", dbOrderId)
          .single();

        const orderEvent = orderData?.events as unknown as { organization_id: string } | null;
        if (orderEvent?.organization_id) {
          supabase.functions
            .invoke("zapier-trigger", {
              body: {
                org_id: orderEvent.organization_id,
                event_type: "registration.completed",
                payload: { order_id: dbOrderId },
              },
            })
            .catch(() => {});
        }
        break;
      }

      case "PAYMENT.CAPTURE.DENIED":
      case "PAYMENT.CAPTURE.REVERSED": {
        const capture = event.resource;
        const dbOrderId = capture?.custom_id ?? null;
        if (!dbOrderId) break;

        const { data: items } = await supabase
          .from("order_items")
          .select("ticket_tier_id, quantity")
          .eq("order_id", dbOrderId);

        if (items) {
          for (const item of items) {
            await supabase.rpc("release_reservation", {
              p_tier_id: item.ticket_tier_id,
              p_quantity: item.quantity,
            });
          }
        }

        await supabase
          .from("orders")
          .update({ status: "cancelled" })
          .eq("id", dbOrderId)
          .eq("status", "awaiting_payment");
        break;
      }

      case "CUSTOMER.DISPUTE.CREATED": {
        const dispute = event.resource;
        const captureId = dispute?.disputed_transactions?.[0]?.seller_transaction_id;
        if (!captureId) break;

        await supabase
          .from("orders")
          .update({ status: "partially_refunded" })
          .eq("paypal_capture_id", captureId);
        break;
      }

      case "MERCHANT.ONBOARDING.COMPLETED": {
        const merchant = event.resource;
        const orgId = merchant?.tracking_id;
        const merchantId = merchant?.merchant_id;
        if (!orgId || !merchantId) break;

        await supabase
          .from("organizations")
          .update({
            paypal_merchant_id: merchantId,
            paypal_account_status: "active",
            paypal_charges_enabled: true,
            paypal_payouts_enabled: true,
          })
          .eq("id", orgId);
        break;
      }

      case "MERCHANT.PARTNER-CONSENT.REVOKED": {
        const data = event.resource;
        const merchantId = data?.merchant_id;
        if (!merchantId) break;

        await supabase
          .from("organizations")
          .update({
            paypal_charges_enabled: false,
            paypal_payouts_enabled: false,
            paypal_account_status: "restricted",
          })
          .eq("paypal_merchant_id", merchantId);
        break;
      }

      default:
        break;
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    await supabase
      .from("payment_webhook_events")
      .update({ error: err instanceof Error ? err.message : String(err) })
      .eq("id", event.id);

    console.error("PayPal webhook error:", err);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
