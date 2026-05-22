import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/session";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { QrCode, ExternalLink } from "lucide-react";

interface Props {
  params: Promise<{ eventId: string }>;
}

export default async function CheckInDashboardPage({ params }: Props) {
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

  const { data: membership } = await supabase
    .from("organization_members")
    .select("role")
    .eq("organization_id", event.organization_id)
    .eq("user_id", user.id)
    .single();

  if (!membership || !["owner", "admin", "member"].includes(membership.role)) redirect("/organizer/dashboard");

  const [{ count: total }, { count: checkedIn }] = await Promise.all([
    supabase
      .from("tickets")
      .select("*", { count: "exact", head: true })
      .eq("event_id", eventId)
      .in("status", ["active", "checked_in"]),
    supabase
      .from("tickets")
      .select("*", { count: "exact", head: true })
      .eq("event_id", eventId)
      .eq("status", "checked_in"),
  ]);

  const rate = total && total > 0 ? Math.round(((checkedIn ?? 0) / total) * 100) : 0;

  return (
    <div className="p-6 lg:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Check-In</h1>
          <Button asChild>
            <Link href={`/staff/checkin/${eventId}`} target="_blank">
              <ExternalLink className="mr-2 h-4 w-4" /> Open Scanner
            </Link>
          </Button>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          {[
            { label: "Checked In", value: checkedIn ?? 0 },
            { label: "Total Tickets", value: total ?? 0 },
            { label: "Attendance Rate", value: `${rate}%` },
          ].map((stat) => (
            <Card key={stat.label}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{stat.label}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stat.value}</div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardContent className="py-10 text-center space-y-4">
            <QrCode className="h-16 w-16 mx-auto text-primary/40" />
            <div>
              <p className="font-medium">Open the scanner on any device</p>
              <p className="text-sm text-muted-foreground mt-1">
                Share the scanner URL with your check-in staff. Works offline.
              </p>
            </div>
            <Button asChild>
              <Link href={`/staff/checkin/${eventId}`} target="_blank">
                <ExternalLink className="mr-2 h-4 w-4" /> Open Check-In Scanner
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
  );
}
