import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/session";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils/currency";
import { Download } from "lucide-react";

interface Props {
  params: Promise<{ eventId: string }>;
}

export default async function RegistrationsPage({ params }: Props) {
  const { eventId } = await params;
  const user = await getAuthUser();
  if (!user) redirect("/auth/login");

  const supabase = createClient();

  const { data: event } = await supabase
    .from("events")
    .select("id, title, organization_id")
    .eq("id", eventId)
    .single();

  if (!event) notFound();

  // Membership check and tickets load in parallel once we have the event
  const [{ data: membership }, { data: tickets }] = await Promise.all([
    supabase
      .from("organization_members")
      .select("role")
      .eq("organization_id", event.organization_id)
      .eq("user_id", user.id)
      .single(),
    supabase
      .from("tickets")
      .select(`
        id, status, attendee_name, attendee_email, price_paid_cents, created_at,
        ticket_tiers(name),
        profiles!tickets_user_id_fkey(full_name, email)
      `)
      .eq("event_id", eventId)
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  if (!membership || !["owner", "admin", "member"].includes(membership.role)) redirect("/organizer/dashboard");

  const statusColor: Record<string, any> = {
    active: "default",
    checked_in: "success",
    cancelled: "destructive",
    refunded: "secondary",
  };

  return (
    <div className="p-6 lg:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Registrations</h1>
          <Button variant="outline" asChild>
            <a href={`/api/export/${eventId}`}>
              <Download className="h-4 w-4 mr-2" /> Export CSV
            </a>
          </Button>
        </div>

        <p className="text-muted-foreground text-sm">
          {tickets?.length ?? 0} tickets total
        </p>

        <div className="rounded-lg border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b">
              <tr>
                <th className="text-left p-3 font-medium">Attendee</th>
                <th className="text-left p-3 font-medium">Ticket</th>
                <th className="text-left p-3 font-medium">Amount</th>
                <th className="text-left p-3 font-medium">Status</th>
                <th className="text-left p-3 font-medium">Registered</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {tickets?.map((ticket: any) => (
                <tr key={ticket.id} className="hover:bg-muted/30 transition-colors">
                  <td className="p-3">
                    <p className="font-medium">
                      {ticket.attendee_name || ticket.profiles?.full_name || "—"}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {ticket.attendee_email || ticket.profiles?.email}
                    </p>
                  </td>
                  <td className="p-3 text-muted-foreground">{ticket.ticket_tiers?.name}</td>
                  <td className="p-3">
                    {ticket.price_paid_cents === 0
                      ? "Free"
                      : formatCurrency(ticket.price_paid_cents)}
                  </td>
                  <td className="p-3">
                    <Badge variant={statusColor[ticket.status] ?? "outline"}>
                      {ticket.status}
                    </Badge>
                  </td>
                  <td className="p-3 text-muted-foreground text-xs">
                    {new Date(ticket.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {(!tickets || tickets.length === 0) && (
            <div className="text-center py-12 text-muted-foreground">No registrations yet.</div>
          )}
        </div>
      </div>
  );
}
