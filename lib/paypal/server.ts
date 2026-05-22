const PAYPAL_BASE =
  process.env.NODE_ENV === "production" && process.env.PAYPAL_SANDBOX !== "true"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";

async function getAccessToken(): Promise<string> {
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error("PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET must be set");
  }

  const res = await fetch(`${PAYPAL_BASE}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
    },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });

  if (!res.ok) throw new Error(`PayPal token error: ${res.status}`);
  const data = await res.json();
  return data.access_token as string;
}

async function paypalFetch(path: string, options: RequestInit = {}) {
  const token = await getAccessToken();
  const res = await fetch(`${PAYPAL_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers ?? {}),
    },
  });
  return res;
}

export interface CreateOrderParams {
  dbOrderId: string;
  eventTitle: string;
  totalCents: number;
  currency: string;
  platformFeeCents: number;
  paypalMerchantId?: string | null;
  items: { name: string; unitCents: number; quantity: number }[];
}

export async function createPayPalOrder(params: CreateOrderParams) {
  const {
    dbOrderId,
    eventTitle,
    totalCents,
    currency,
    platformFeeCents,
    paypalMerchantId,
    items,
  } = params;

  const currencyCode = currency.toUpperCase();
  const total = (totalCents / 100).toFixed(2);
  const itemTotal = items
    .reduce((sum, i) => sum + i.unitCents * i.quantity, 0);
  const itemTotalFormatted = (itemTotal / 100).toFixed(2);

  const purchaseUnit: Record<string, unknown> = {
    reference_id: dbOrderId,
    description: eventTitle,
    amount: {
      currency_code: currencyCode,
      value: total,
      breakdown: {
        item_total: { currency_code: currencyCode, value: itemTotalFormatted },
      },
    },
    items: items.map((i) => ({
      name: i.name,
      unit_amount: { currency_code: currencyCode, value: (i.unitCents / 100).toFixed(2) },
      quantity: String(i.quantity),
    })),
  };

  // Marketplace split: route payment to organizer, deduct platform fee
  if (paypalMerchantId && platformFeeCents > 0) {
    purchaseUnit.payee = { merchant_id: paypalMerchantId };
    purchaseUnit.payment_instruction = {
      disbursement_mode: "INSTANT",
      platform_fees: [
        {
          amount: {
            currency_code: currencyCode,
            value: (platformFeeCents / 100).toFixed(2),
          },
        },
      ],
    };
  }

  const headers: Record<string, string> = {};
  if (process.env.PAYPAL_PARTNER_ATTRIBUTION_ID) {
    headers["PayPal-Partner-Attribution-Id"] = process.env.PAYPAL_PARTNER_ATTRIBUTION_ID;
  }

  const res = await paypalFetch("/v2/checkout/orders", {
    method: "POST",
    headers,
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [purchaseUnit],
      application_context: {
        brand_name: "Eventry",
        locale: "en-US",
        shipping_preference: "NO_SHIPPING",
        user_action: "PAY_NOW",
      },
    }),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(`PayPal createOrder failed: ${JSON.stringify(err)}`);
  }

  return (await res.json()) as { id: string; status: string };
}

export async function capturePayPalOrder(paypalOrderId: string) {
  const res = await paypalFetch(`/v2/checkout/orders/${paypalOrderId}/capture`, {
    method: "POST",
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(`PayPal capture failed: ${JSON.stringify(err)}`);
  }

  return (await res.json()) as {
    id: string;
    status: string;
    purchase_units: Array<{
      payments: { captures: Array<{ id: string; status: string }> };
    }>;
  };
}

export async function verifyPayPalWebhook(
  headers: Record<string, string>,
  rawBody: string
): Promise<boolean> {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID;
  if (!webhookId) return false;

  const res = await paypalFetch("/v1/notifications/verify-webhook-signature", {
    method: "POST",
    body: JSON.stringify({
      auth_algo: headers["paypal-auth-algo"],
      cert_url: headers["paypal-cert-url"],
      transmission_id: headers["paypal-transmission-id"],
      transmission_sig: headers["paypal-transmission-sig"],
      transmission_time: headers["paypal-transmission-time"],
      webhook_id: webhookId,
      webhook_event: JSON.parse(rawBody),
    }),
  });

  if (!res.ok) return false;
  const data = await res.json();
  return data.verification_status === "SUCCESS";
}

export async function createPartnerReferral(
  orgId: string,
  returnUrl: string
): Promise<string> {
  const res = await paypalFetch("/v2/customer/partner-referrals", {
    method: "POST",
    body: JSON.stringify({
      tracking_id: orgId,
      operations: [
        {
          operation: "API_INTEGRATION",
          api_integration_preference: {
            rest_api_integration: {
              integration_method: "PAYPAL",
              integration_type: "THIRD_PARTY",
              third_party_details: {
                features: ["PAYMENT", "REFUND"],
              },
            },
          },
        },
      ],
      products: ["EXPRESS_CHECKOUT"],
      legal_consents: [{ type: "SHARE_DATA_CONSENT", granted: true }],
      partner_config_override: { return_url: returnUrl },
    }),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(`PayPal partner referral failed: ${JSON.stringify(err)}`);
  }

  const data = await res.json();
  const link = data.links?.find((l: { rel: string; href: string }) => l.rel === "action_url");
  if (!link) throw new Error("No action_url in PayPal partner referral response");
  return link.href as string;
}
