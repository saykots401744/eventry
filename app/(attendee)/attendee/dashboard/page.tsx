import { redirect } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/session";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatEventDateRange } from "@/lib/utils/date";
import { Calendar, ArrowRight, Ticket, Building2, Clock, XCircle } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "My Events" };

export default async function AttendeeDashboard() {
  const user = await getAuthUser();
  if (!user) redirect("/auth/login");

  const supabase = createClient();

  const [{ data: tickets }, { data: profile }, { data: application }] = await Promise.all([
    supabase
      .from("tickets")
      .select(`
        id, status, created_at,
        events(id, title, slug, starts_at, ends_at, cover_image_url, status, is_virtual, venue_city),
        ticket_tiers(name)
      `)
      .eq("user_id", user.id)
      .neq("status", "refunded")
      .order("created_at", { ascending: false }),
    supabase.from("profiles").select("role").eq("id", user.id).single(),
    supabase
      .from("organizer_applications")
      .select("status, rejection_reason")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const upcoming = tickets?.filter(
    (t: any) => t.events && new Date(t.events.ends_at) > new Date()
  ) || [];
  const past = tickets?.filter(
    (t: any) => t.events && new Date(t.events.ends_at) <= new Date()
  ) || [];

  const isAttendee = profile?.role === "attendee";
  const appStatus = application?.status;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">My Events</h1>
        <Button asChild>
          <Link href="/events">
            Browse Events <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      </div>

      {/* Organizer CTA — shown only to attendees */}
      {isAttendee && (
        <div className={`rounded-xl border p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4 ${
          appStatus === "pending"
            ? "bg-amber-50 border-amber-200 dark:bg-amber-900/10 dark:border-amber-800"
            : appStatus === "rejected"
            ? "bg-destructive/5 border-destructive/20"
            : "bg-primary/5 border-primary/20"
        }`}>
          <div className={`rounded-full p-3 shrink-0 ${
            appStatus === "pending" ? "bg-amber-100 dark:bg-amber-900/30"
            : appStatus === "rejected" ? "bg-destructive/10"
            : "bg-primary/10"
          }`}>
            {appStatus === "pending" ? (
              <Clock className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            ) : appStatus === "rejected" ? (
              <XCircle className="h-5 w-5 text-destructive" />
            ) : (
              <Building2 className="h-5 w-5 text-primary" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            {appStatus === "pending" ? (
              <>
                <p className="font-semibold text-sm">Application under review</p>
                <p className="text-sm text-muted-foreground mt-0.5">
                  We're reviewing your organizer application. You'll get access once approved.
                </p>
              </>
            ) : appStatus === "rejected" ? (
              <>
                <p className="font-semibold text-sm text-destructive">Application not approved</p>
                <p className="text-sm text-muted-foreground mt-0.5">
                  {application?.rejection_reason || "Your application was not approved."}
                </p>
              </>
            ) : (
              <>
                <p className="font-semibold text-sm">Want to host events on Eventry?</p>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Apply to become an organizer and start selling tickets in minutes.
                </p>
              </>
            )}
          </div>
          {appStatus !== "pending" && (
            <Button size="sm" variant={appStatus === "rejected" ? "outline" : "default"} asChild className="shrink-0">
              <Link href="/attendee/become-organizer">
                {appStatus === "rejected" ? "Apply Again" : "Apply Now"}
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Link>
            </Button>
          )}
        </div>
      )}

      {upcoming.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold mb-4">Upcoming</h2>
          <div className="space-y-3">
            {upcoming.map((ticket: any) => (
              <TicketRow key={ticket.id} ticket={ticket} />
            ))}
          </div>
        </section>
      )}

      {past.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold mb-4 text-muted-foreground">Past Events</h2>
          <div className="space-y-3 opacity-75">
            {past.map((ticket: any) => (
              <TicketRow key={ticket.id} ticket={ticket} />
            ))}
          </div>
        </section>
      )}

      {!tickets?.length && (
        <div className="text-center py-16 border rounded-xl bg-muted/30">
          <Ticket className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="font-semibold text-lg">No tickets yet</h3>
          <p className="text-muted-foreground mt-1">
            Register for an event to see your tickets here.
          </p>
          <Button className="mt-4" asChild>
            <Link href="/events">Browse Events</Link>
          </Button>
        </div>
      )}
    </div>
  );
}

function TicketRow({ ticket }: { ticket: any }) {
  const event = ticket.events;
  const statusColor: Record<string, any> = {
    active: "default",
    checked_in: "success",
    cancelled: "destructive",
  };

  return (
    <Link href={`/attendee/tickets/${ticket.id}`}>
      <Card className="hover:border-primary/50 transition-colors">
        <CardContent className="flex items-center gap-4 p-4">
          <div className="h-14 w-20 rounded-md overflow-hidden bg-muted shrink-0">
            {event.cover_image_url ? (
              <Image
                src={event.cover_image_url}
                alt={event.title}
                width={80}
                height={56}
                className="object-cover w-full h-full"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Calendar className="h-6 w-6 text-muted-foreground/50" />
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <p className="font-medium truncate">{event.title}</p>
            <p className="text-sm text-muted-foreground">
              {formatEventDateRange(event.starts_at, event.ends_at)}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">{ticket.ticket_tiers?.name}</p>
          </div>

          <Badge variant={statusColor[ticket.status] ?? "outline"}>{ticket.status}</Badge>
        </CardContent>
      </Card>
    </Link>
  );
}
