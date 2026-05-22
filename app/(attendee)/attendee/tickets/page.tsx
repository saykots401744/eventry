import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/session";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatEventDateRange } from "@/lib/utils/date";
import { Calendar, QrCode } from "lucide-react";

export default async function TicketsPage() {
  const user = await getAuthUser();
  if (!user) redirect("/auth/login");

  const supabase = createClient();

  const { data: tickets } = await supabase
    .from("tickets")
    .select(`
      id, status, created_at,
      events(title, slug, starts_at, ends_at),
      ticket_tiers(name)
    `)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const statusColor: Record<string, any> = {
    active: "default",
    checked_in: "success",
    cancelled: "destructive",
    refunded: "secondary",
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">My Tickets</h1>

      {tickets && tickets.length > 0 ? (
        <div className="space-y-3">
          {tickets.map((ticket: any) => (
            <Link key={ticket.id} href={`/attendee/tickets/${ticket.id}`}>
              <Card className="hover:border-primary/50 transition-colors">
                <CardContent className="flex items-center gap-4 p-4">
                  <QrCode className="h-8 w-8 text-primary/40 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{ticket.events?.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {ticket.events && formatEventDateRange(ticket.events.starts_at, ticket.events.ends_at)}
                    </p>
                    <p className="text-xs text-muted-foreground">{ticket.ticket_tiers?.name}</p>
                  </div>
                  <Badge variant={statusColor[ticket.status] ?? "outline"}>{ticket.status}</Badge>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <div className="text-center py-16 text-muted-foreground">
          <Calendar className="h-12 w-12 mx-auto mb-4 opacity-40" />
          <p>No tickets yet.</p>
          <Link href="/events" className="text-primary hover:underline text-sm mt-2 block">
            Browse events →
          </Link>
        </div>
      )}
    </div>
  );
}
