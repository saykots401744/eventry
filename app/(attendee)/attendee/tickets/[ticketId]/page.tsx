import { notFound, redirect } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/session";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatEventDateRange } from "@/lib/utils/date";
import { formatCurrency } from "@/lib/utils/currency";
import { Calendar, MapPin, Wifi, Download, QrCode } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "My Ticket" };

interface Props {
  params: Promise<{ ticketId: string }>;
}

export default async function TicketDetailPage({ params }: Props) {
  const { ticketId } = await params;
  const user = await getAuthUser();
  if (!user) redirect("/auth/login");

  const supabase = createClient();

  const { data: ticket } = await supabase
    .from("tickets")
    .select(`
      *,
      events(*, organizations(name)),
      ticket_tiers(name, description, perks),
      orders(total_cents, currency, completed_at)
    `)
    .eq("id", ticketId)
    .eq("user_id", user.id)
    .single();

  if (!ticket) notFound();

  const event = ticket.events as any;
  const tier = ticket.ticket_tiers as any;
  const order = ticket.orders as any;

  const statusColor: Record<string, any> = {
    active: "default",
    checked_in: "success",
    cancelled: "destructive",
    refunded: "secondary",
  };

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Your Ticket</h1>
        <Badge variant={statusColor[ticket.status] ?? "outline"}>{ticket.status}</Badge>
      </div>

      {/* QR Code Card */}
      <Card className="text-center">
        <CardContent className="pt-6 pb-6 space-y-4">
          <div className="mx-auto w-fit p-4 bg-white rounded-xl border shadow-sm">
            {/* QR rendered as image from /api/qr/:ticketId */}
            <Image
              src={`/api/qr/${ticket.id}`}
              alt="Ticket QR Code"
              width={200}
              height={200}
              className="block"
              unoptimized
            />
          </div>
          <div>
            <p className="font-mono text-xs text-muted-foreground">{ticket.qr_token.substring(0, 16)}…</p>
          </div>
          <p className="text-sm text-muted-foreground">Show this QR code at the event entrance</p>
          <Button variant="outline" size="sm" asChild>
            <a href={`/api/qr/${ticket.id}`} download={`ticket-${ticket.id}.png`}>
              <Download className="h-4 w-4 mr-2" /> Save QR Code
            </a>
          </Button>
        </CardContent>
      </Card>

      {/* Event Details */}
      <Card>
        <CardContent className="pt-6 space-y-4">
          <h2 className="font-semibold text-lg">{event.title}</h2>

          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Calendar className="h-4 w-4 shrink-0" />
              <span>{formatEventDateRange(event.starts_at, event.ends_at)}</span>
            </div>
            {event.is_virtual ? (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Wifi className="h-4 w-4 shrink-0" />
                <span>Virtual Event — link will be shared before the event</span>
              </div>
            ) : event.venue_name ? (
              <div className="flex items-center gap-2 text-muted-foreground">
                <MapPin className="h-4 w-4 shrink-0" />
                <span>
                  {[event.venue_name, event.venue_city, event.venue_state].filter(Boolean).join(", ")}
                </span>
              </div>
            ) : null}
          </div>

          <Separator />

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground">Ticket Type</p>
              <p className="font-medium">{tier?.name}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Attendee</p>
              <p className="font-medium">{ticket.attendee_name || user.email}</p>
            </div>
            {order && (
              <div>
                <p className="text-muted-foreground">Amount Paid</p>
                <p className="font-medium">
                  {order.total_cents === 0
                    ? "Free"
                    : formatCurrency(ticket.price_paid_cents, order.currency)}
                </p>
              </div>
            )}
            {ticket.checked_in_at && (
              <div>
                <p className="text-muted-foreground">Checked In</p>
                <p className="font-medium text-green-600">
                  {new Date(ticket.checked_in_at).toLocaleTimeString()}
                </p>
              </div>
            )}
          </div>

          {tier?.perks && tier.perks.length > 0 && (
            <>
              <Separator />
              <div>
                <p className="text-sm font-medium mb-2">Includes</p>
                <ul className="space-y-1">
                  {tier.perks.map((perk: string) => (
                    <li key={perk} className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span className="text-primary">✓</span> {perk}
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex gap-3">
        <Button variant="outline" className="flex-1" asChild>
          <a href={`/api/calendar/${event.id}`}>
            <Download className="h-4 w-4 mr-2" /> Add to Calendar
          </a>
        </Button>
        <Button className="flex-1" asChild>
          <Link href={`/events/${event.slug}`}>View Event</Link>
        </Button>
      </div>
    </div>
  );
}
