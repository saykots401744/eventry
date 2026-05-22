import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/session";
import { QRScanner } from "@/components/checkin/QRScanner";
import { formatEventDateRange } from "@/lib/utils/date";
import { Badge } from "@/components/ui/badge";

interface Props {
  params: Promise<{ eventId: string }>;
}

export default async function CheckInPage({ params }: Props) {
  const { eventId } = await params;
  const user = await getAuthUser();
  if (!user) redirect("/auth/login");

  const supabase = createClient();

  const { data: event } = await supabase
    .from("events")
    .select("id, title, slug, starts_at, ends_at, status, organization_id")
    .eq("id", eventId)
    .single();

  if (!event) notFound();

  // Verify access
  const { data: membership } = await supabase
    .from("organization_members")
    .select("role")
    .eq("organization_id", event.organization_id)
    .eq("user_id", user.id)
    .single();

  if (!membership) redirect("/staff/checkin");

  // Live attendance stats
  const { count: totalTickets } = await supabase
    .from("tickets")
    .select("*", { count: "exact", head: true })
    .eq("event_id", eventId)
    .in("status", ["active", "checked_in"]);

  const { count: checkedIn } = await supabase
    .from("tickets")
    .select("*", { count: "exact", head: true })
    .eq("event_id", eventId)
    .eq("status", "checked_in");

  const rate =
    totalTickets && totalTickets > 0
      ? Math.round(((checkedIn ?? 0) / totalTickets) * 100)
      : 0;

  return (
    <div className="container py-6 max-w-lg space-y-6">
      {/* Event header */}
      <div className="space-y-1">
        <h1 className="text-xl font-bold">{event.title}</h1>
        <p className="text-sm text-muted-foreground">
          {formatEventDateRange(event.starts_at, event.ends_at)}
        </p>
      </div>

      {/* Live stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-lg border p-3 text-center">
          <p className="text-2xl font-bold">{checkedIn ?? 0}</p>
          <p className="text-xs text-muted-foreground">Checked In</p>
        </div>
        <div className="rounded-lg border p-3 text-center">
          <p className="text-2xl font-bold">{totalTickets ?? 0}</p>
          <p className="text-xs text-muted-foreground">Total Tickets</p>
        </div>
        <div className="rounded-lg border p-3 text-center">
          <p className="text-2xl font-bold">{rate}%</p>
          <p className="text-xs text-muted-foreground">Attendance</p>
        </div>
      </div>

      {/* QR Scanner */}
      <QRScanner eventId={eventId} />
    </div>
  );
}
