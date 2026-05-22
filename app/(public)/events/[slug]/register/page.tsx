"use client";

import { use, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatCurrency } from "@/lib/utils/currency";
import { Loader2, Minus, Plus, Tag, AlertCircle } from "lucide-react";
import { PayPalCheckoutButton } from "@/components/paypal/PayPalCheckoutButton";

interface TicketTier {
  id: string;
  name: string;
  description: string | null;
  price: number;
  currency: string;
  quantity_available: number | null;
  availability_status: string;
  max_per_order: number;
  min_per_order: number;
  perks: string[] | null;
}

interface Props {
  params: Promise<{ slug: string }>;
}

export default function RegisterPage({ params }: Props) {
  const { slug } = use(params);
  const router = useRouter();
  const [event, setEvent] = useState<any>(null);
  const [tiers, setTiers] = useState<TicketTier[]>([]);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [promoCode, setPromoCode] = useState("");
  const [promoDiscount, setPromoDiscount] = useState<number | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);
  const [freeLoading, setFreeLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => setUser(data.user));

    // Fetch event + tiers
    supabase
      .from("events")
      .select("id, title, slug, starts_at, ends_at, timezone, status")
      .eq("slug", slug)
      .eq("status", "published")
      .single()
      .then(({ data }) => {
        if (data) {
          setEvent(data);
          return supabase
            .from("ticket_tier_availability")
            .select("*")
            .eq("event_id", data.id)
            .eq("is_visible", true)
            .order("sort_order");
        }
      })
      .then((res) => {
        if (res?.data) {
          setTiers(res.data as TicketTier[]);
          const initial: Record<string, number> = {};
          res.data.forEach((t: TicketTier) => (initial[t.id] = 0));
          setQuantities(initial);
        }
      });
  }, [slug]);

  function setQty(tierId: string, qty: number) {
    const tier = tiers.find((t) => t.id === tierId)!;
    const max = Math.min(tier.max_per_order, tier.quantity_available ?? tier.max_per_order);
    setQuantities((prev) => ({ ...prev, [tierId]: Math.max(0, Math.min(qty, max)) }));
  }

  const subtotal = tiers.reduce(
    (sum, t) => sum + t.price * (quantities[t.id] || 0),
    0
  );

  const totalItems = Object.values(quantities).reduce((a, b) => a + b, 0);
  const total = Math.max(0, subtotal - (promoDiscount || 0));

  async function applyPromo() {
    if (!promoCode.trim() || !event) return;
    setPromoLoading(true);
    setPromoError(null);

    const supabase = createClient();
    const { data } = await supabase.rpc("validate_promo_code", {
      p_code: promoCode.trim(),
      p_event_id: event.id,
      p_user_id: user?.id || null,
      p_subtotal_cents: subtotal,
    });

    if (data?.valid) {
      setPromoDiscount(data.discount_cents);
    } else {
      setPromoError(data?.error || "Invalid promo code");
    }
    setPromoLoading(false);
  }

  const checkoutItems = tiers
    .filter((t) => quantities[t.id] > 0)
    .map((t) => ({ tier_id: t.id, quantity: quantities[t.id] }));

  async function handleFreeCheckout() {
    if (!user) {
      router.push(`/auth/login?redirect=/events/${slug}/register`);
      return;
    }
    setFreeLoading(true);
    setError(null);

    const res = await fetch("/api/checkout/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event_id: event.id,
        items: checkoutItems,
        promo_code: promoDiscount ? promoCode : undefined,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to register");
      setFreeLoading(false);
      return;
    }
    window.location.href = data.url;
  }

  if (!event) {
    return (
      <div className="container py-20 flex justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="container py-10 max-w-2xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Register for {event.title}</h1>
        <p className="text-muted-foreground text-sm mt-1">Select your tickets below</p>
      </div>

      <div className="space-y-4 mb-6">
        {tiers.map((tier) => {
          const qty = quantities[tier.id] || 0;
          const isSoldOut = tier.availability_status === "sold_out";

          return (
            <Card key={tier.id} className={isSoldOut ? "opacity-60" : ""}>
              <CardContent className="p-4 flex items-center gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{tier.name}</span>
                    {tier.availability_status === "low_stock" && (
                      <Badge variant="warning" className="text-xs">Few left</Badge>
                    )}
                    {isSoldOut && <Badge variant="secondary">Sold Out</Badge>}
                  </div>
                  {tier.description && (
                    <p className="text-sm text-muted-foreground mt-0.5">{tier.description}</p>
                  )}
                  <p className="text-sm font-semibold mt-1">
                    {tier.price === 0 ? "Free" : formatCurrency(tier.price, tier.currency)}
                  </p>
                </div>

                {!isSoldOut && (
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => setQty(tier.id, qty - 1)}
                      disabled={qty === 0}
                    >
                      <Minus className="h-3 w-3" />
                    </Button>
                    <span className="w-8 text-center font-medium text-sm">{qty}</span>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => setQty(tier.id, qty + 1)}
                      disabled={
                        qty >= tier.max_per_order ||
                        (tier.quantity_available !== null && qty >= tier.quantity_available)
                      }
                    >
                      <Plus className="h-3 w-3" />
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Promo Code */}
      {subtotal > 0 && (
        <div className="flex gap-2 mb-6">
          <div className="relative flex-1">
            <Tag className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Promo code"
              value={promoCode}
              onChange={(e) => {
                setPromoCode(e.target.value.toUpperCase());
                setPromoDiscount(null);
                setPromoError(null);
              }}
            />
          </div>
          <Button variant="outline" onClick={applyPromo} disabled={promoLoading || !promoCode}>
            {promoLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Apply"}
          </Button>
        </div>
      )}
      {promoError && (
        <p className="text-sm text-destructive flex items-center gap-1 mb-4">
          <AlertCircle className="h-3.5 w-3.5" /> {promoError}
        </p>
      )}
      {promoDiscount !== null && promoDiscount > 0 && (
        <p className="text-sm text-green-600 mb-4">
          ✓ Promo applied — saving {formatCurrency(promoDiscount)}
        </p>
      )}

      {/* Order Summary */}
      {totalItems > 0 && (
        <Card className="mb-6">
          <CardContent className="pt-4 space-y-2">
            {tiers
              .filter((t) => quantities[t.id] > 0)
              .map((t) => (
                <div key={t.id} className="flex justify-between text-sm">
                  <span>
                    {t.name} × {quantities[t.id]}
                  </span>
                  <span>{t.price === 0 ? "Free" : formatCurrency(t.price * quantities[t.id], t.currency)}</span>
                </div>
              ))}
            {promoDiscount !== null && promoDiscount > 0 && (
              <div className="flex justify-between text-sm text-green-600">
                <span>Promo discount</span>
                <span>-{formatCurrency(promoDiscount)}</span>
              </div>
            )}
            <Separator />
            <div className="flex justify-between font-semibold">
              <span>Total</span>
              <span>{total === 0 ? "Free" : formatCurrency(total)}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {error && (
        <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md p-3 mb-4">
          {error}
        </div>
      )}

      {totalItems === 0 && (
        <Button className="w-full" size="lg" disabled>
          Select tickets to continue
        </Button>
      )}

      {totalItems > 0 && total === 0 && (
        <Button
          className="w-full"
          size="lg"
          onClick={handleFreeCheckout}
          disabled={freeLoading}
        >
          {freeLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Register for Free
        </Button>
      )}

      {totalItems > 0 && total > 0 && user && (
        <PayPalCheckoutButton
          eventId={event.id}
          items={checkoutItems}
          promoCode={promoDiscount ? promoCode : undefined}
        />
      )}

      {totalItems > 0 && total > 0 && !user && (
        <Button
          className="w-full"
          size="lg"
          onClick={() => router.push(`/auth/login?redirect=/events/${slug}/register`)}
        >
          Sign in to pay
        </Button>
      )}

      {!user && totalItems === 0 && (
        <p className="text-center text-sm text-muted-foreground mt-3">
          You&apos;ll be asked to sign in before checkout
        </p>
      )}
    </div>
  );
}
