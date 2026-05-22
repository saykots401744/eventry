import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/session";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatEventDateRange } from "@/lib/utils/date";
import { CheckCircle2, Calendar, Ticket } from "lucide-react";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ order_id?: string }>;
}

export default async function ConfirmationPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { order_id } = await searchParams;
  const user = await getAuthUser();
  if (!user) redirect(`/auth/login?redirect=/events/${slug}/register/confirmation`);

  const supabase = createClient();

  let orderQuery;
  if (order_id) {
    orderQuery = supabase
      .from("orders")
      .select("*, events(title, slug, starts_at, ends_at), tickets(*)")
      .eq("id", order_id)
      .eq("user_id", user.id)
      .single() as any;
  } else {
    orderQuery = supabase
      .from("orders")
      .select("*, events(title, slug, starts_at, ends_at), tickets(*)")
      .eq("user_id", user.id)
      .eq("status", "completed")
      .order("created_at", { ascending: false })
      .limit(1);
  }

  const { data: order } = await orderQuery;
  const orderData = Array.isArray(order) ? order[0] : order;
  const event = orderData?.events as any;
  const tickets = orderData?.tickets || [];

  return (
    <div className="container py-20 max-w-md text-center space-y-6">
      <div className="flex justify-center">
        <div className="h-20 w-20 rounded-full bg-green-100 flex items-center justify-center">
          <CheckCircle2 className="h-10 w-10 text-green-600" />
        </div>
      </div>

      <div>
        <h1 className="text-2xl font-bold">You&apos;re registered!</h1>
        {event && (
          <p className="text-muted-foreground mt-2">
            You have {tickets.length} ticket{tickets.length !== 1 ? "s" : ""} for{" "}
            <strong>{event.title}</strong>
          </p>
        )}
      </div>

      {event && (
        <Card>
          <CardContent className="pt-4 text-left space-y-3">
            <div className="flex items-center gap-2 text-sm">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span>{formatEventDateRange(event.starts_at, event.ends_at)}</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <Ticket className="h-4 w-4 text-muted-foreground" />
              <span>{tickets.length} ticket{tickets.length !== 1 ? "s" : ""} issued</span>
            </div>
          </CardContent>
        </Card>
      )}

      <p className="text-sm text-muted-foreground">
        A confirmation email has been sent to <strong>{user.email}</strong>.
        Your QR codes are ready in your ticket dashboard.
      </p>

      <div className="flex flex-col gap-3">
        <Button asChild>
          <Link href="/attendee/tickets">View My Tickets</Link>
        </Button>
        {event && (
          <Button variant="outline" asChild>
            <Link href={`/events/${event.slug}`}>Back to Event</Link>
          </Button>
        )}
      </div>
    </div>
  );
}
