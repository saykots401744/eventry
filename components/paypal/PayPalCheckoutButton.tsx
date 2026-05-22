"use client";

import { useRef, useState } from "react";
import { PayPalButtons, PayPalScriptProvider } from "@paypal/react-paypal-js";
import { Loader2 } from "lucide-react";

interface Props {
  eventId: string;
  items: { tier_id: string; quantity: number }[];
  promoCode?: string;
}

export function PayPalCheckoutButton({ eventId, items, promoCode }: Props) {
  const dbOrderIdRef = useRef<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);

  const clientId = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;
  if (!clientId) return null;

  return (
    <PayPalScriptProvider
      options={{
        clientId,
        currency: "USD",
        intent: "capture",
        components: "buttons",
      }}
    >
      {capturing && (
        <div className="flex items-center justify-center gap-2 py-3 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Confirming your payment…
        </div>
      )}

      {!capturing && (
        <PayPalButtons
          style={{ layout: "vertical", shape: "rect", label: "pay" }}
          forceReRender={[eventId, JSON.stringify(items), promoCode]}
          createOrder={async () => {
            setError(null);
            const res = await fetch("/api/checkout/create-order", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                event_id: eventId,
                items,
                promo_code: promoCode || undefined,
              }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Failed to create order");
            dbOrderIdRef.current = data.dbOrderId;
            return data.paypalOrderId;
          }}
          onApprove={async (data) => {
            setCapturing(true);
            try {
              const res = await fetch("/api/checkout/capture-order", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  paypalOrderId: data.orderID,
                  dbOrderId: dbOrderIdRef.current,
                }),
              });
              const result = await res.json();
              if (!res.ok) {
                setError(result.error || "Payment capture failed");
                setCapturing(false);
                return;
              }
              window.location.href = result.url;
            } catch {
              setError("Something went wrong. Please try again.");
              setCapturing(false);
            }
          }}
          onError={(err) => {
            setError("Payment failed. Please try again.");
            console.error("PayPal error:", err);
          }}
          onCancel={() => {
            setError(null);
          }}
        />
      )}

      {error && (
        <p className="text-sm text-destructive mt-2 text-center">{error}</p>
      )}
    </PayPalScriptProvider>
  );
}
