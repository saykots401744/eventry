import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createPayPalOrder } from "@/lib/paypal/server";
import { z } from "zod";

const CheckoutSchema = z.object({
  event_id: z.string().uuid(),
  items: z
    .array(
      z.object({
        tier_id: z.string().uuid(),
        quantity: z.number().int().positive().max(20),
      })
    )
    .min(1),
  promo_code: z.string().optional(),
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
    body = CheckoutSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { event_id, items, promo_code } = body;

  const { data: event } = await supabase
    .from("events")
    .select("*, organizations(paypal_merchant_id, platform_fee_percent, paypal_charges_enabled)")
    .eq("id", event_id)
    .eq("status", "published")
    .single();

  if (!event) {
    return NextResponse.json({ error: "Event not found or not available" }, { status: 404 });
  }

  const org = event.organizations as any;

  const now = new Date();
  if (event.registration_opens_at && new Date(event.registration_opens_at) > now) {
    return NextResponse.json({ error: "Registration has not opened yet" }, { status: 400 });
  }
  if (event.registration_closes_at && new Date(event.registration_closes_at) < now) {
    return NextResponse.json({ error: "Registration has closed" }, { status: 400 });
  }

  const tierIds = items.map((i) => i.tier_id);
  const { data: tiers } = await supabase
    .from("ticket_tier_availability")
    .select("*")
    .in("id", tierIds)
    .eq("event_id", event_id);

  if (!tiers || tiers.length !== tierIds.length) {
    return NextResponse.json({ error: "One or more ticket tiers not found" }, { status: 400 });
  }

  let subtotalCents = 0;
  const lineItems: { name: string; unitCents: number; quantity: number }[] = [];

  for (const item of items) {
    const tier = tiers.find((t: any) => t.id === item.tier_id);
    if (!tier) continue;

    if (tier.availability_status === "sold_out") {
      return NextResponse.json({ error: `${tier.name} is sold out` }, { status: 400 });
    }
    if (tier.quantity_available !== null && tier.quantity_available < item.quantity) {
      return NextResponse.json(
        { error: `Only ${tier.quantity_available} tickets available for ${tier.name}` },
        { status: 400 }
      );
    }
    if (item.quantity > tier.max_per_order) {
      return NextResponse.json(
        { error: `Maximum ${tier.max_per_order} tickets per order for ${tier.name}` },
        { status: 400 }
      );
    }

    subtotalCents += tier.price * item.quantity;
    lineItems.push({
      name: `${event.title} — ${tier.name}`,
      unitCents: tier.price,
      quantity: item.quantity,
    });
  }

  let discountCents = 0;
  let promoCodeId: string | null = null;

  if (promo_code) {
    const { data: promoResult } = await supabase.rpc("validate_promo_code", {
      p_code: promo_code,
      p_event_id: event_id,
      p_user_id: user.id,
      p_subtotal_cents: subtotalCents,
    });

    if (promoResult?.valid) {
      discountCents = promoResult.discount_cents;
      promoCodeId = promoResult.promo_code_id;
    }
  }

  const platformFeePercent = org?.platform_fee_percent ?? 5;
  const totalCents = Math.max(0, subtotalCents - discountCents);
  const platformFeeCents = Math.round(totalCents * (platformFeePercent / 100));
  const isFree = totalCents === 0;

  const admin = createAdminClient();

  const { data: order, error: orderError } = await admin
    .from("orders")
    .insert({
      event_id,
      user_id: user.id,
      promo_code_id: promoCodeId,
      status: "awaiting_payment",
      subtotal_cents: subtotalCents,
      discount_cents: discountCents,
      platform_fee_cents: platformFeeCents,
      total_cents: totalCents,
      expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    })
    .select()
    .single();

  if (orderError || !order) {
    return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
  }

  await admin.from("order_items").insert(
    items.map((item) => {
      const tier = tiers.find((t: any) => t.id === item.tier_id)!;
      return {
        order_id: order.id,
        ticket_tier_id: item.tier_id,
        quantity: item.quantity,
        unit_price_cents: (tier as any).price,
      };
    })
  );

  for (const item of items) {
    const reserved = await admin.rpc("reserve_tickets", {
      p_tier_id: item.tier_id,
      p_quantity: item.quantity,
      p_order_id: order.id,
    });

    if (!reserved.data) {
      await admin.from("orders").update({ status: "cancelled" }).eq("id", order.id);
      return NextResponse.json({ error: "Not enough tickets available" }, { status: 409 });
    }
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  if (isFree) {
    await admin.rpc("confirm_ticket_reservation", {
      p_order_id: order.id,
      p_paypal_order_id: `free_${order.id}`,
    });
    await admin.rpc("generate_tickets_for_order", { p_order_id: order.id });

    return NextResponse.json({
      url: `${appUrl}/events/${event.slug}/register/confirmation?order_id=${order.id}`,
    });
  }

  // Create PayPal order
  const paypalOrder = await createPayPalOrder({
    dbOrderId: order.id,
    eventTitle: event.title,
    totalCents,
    currency: tiers[0]?.currency ?? "usd",
    platformFeeCents: org?.paypal_charges_enabled ? platformFeeCents : 0,
    paypalMerchantId: org?.paypal_merchant_id,
    items: lineItems,
  });

  return NextResponse.json({
    paypalOrderId: paypalOrder.id,
    dbOrderId: order.id,
  });
}
