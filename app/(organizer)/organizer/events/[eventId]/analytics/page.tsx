import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils/currency";
import { TrendingUp, Ticket, Users, DollarSign } from "lucide-react";
import Link from "next/link";

interface Props {
  params: Promise<{ eventId: string }>;
}

export default async function AnalyticsPage({ params }: Props) {
  const { eventId } = await params;
  const user = await getAuthUser();
  if (!user) redirect("/auth/login");

  const supabase = createClient();

  const { data: event } = await supabase
    .from("events")
    .select("id, title, organization_id, capacity")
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

  // Aggregate stats
  const [ticketsRes, checkedInRes, revenueRes, snapshotsRes] = await Promise.all([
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
    supabase
      .from("orders")
      .select("total_cents, platform_fee_cents")
      .eq("event_id", eventId)
      .eq("status", "completed"),
    supabase
      .from("analytics_snapshots")
      .select("snapshot_date, tickets_sold, tickets_checked_in, gross_revenue_cents")
      .eq("event_id", eventId)
      .order("snapshot_date", { ascending: true })
      .limit(30),
  ]);

  const totalTickets = ticketsRes.count ?? 0;
  const checkedIn = checkedInRes.count ?? 0;
  const grossRevenue = (revenueRes.data || []).reduce((s, o) => s + o.total_cents, 0);
  const netRevenue = (revenueRes.data || []).reduce(
    (s, o) => s + (o.total_cents - o.platform_fee_cents),
    0
  );
  const attendanceRate = totalTickets > 0 ? Math.round((checkedIn / totalTickets) * 100) : 0;
  const capacityFill = event.capacity
    ? Math.round((totalTickets / event.capacity) * 100)
    : null;

  const snapshots = snapshotsRes.data || [];

  return (
    <div className="p-6 lg:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Analytics</h1>
          <Button variant="outline" asChild>
            <Link href={`/api/export/${eventId}`}>Export CSV</Link>
          </Button>
        </div>

        {/* Key Metrics */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: "Tickets Sold",
              value: totalTickets.toLocaleString(),
              sub: capacityFill !== null ? `${capacityFill}% of capacity` : "Unlimited capacity",
              icon: Ticket,
            },
            {
              label: "Checked In",
              value: checkedIn.toLocaleString(),
              sub: `${attendanceRate}% attendance rate`,
              icon: Users,
            },
            {
              label: "Gross Revenue",
              value: formatCurrency(grossRevenue),
              sub: "All completed orders",
              icon: DollarSign,
            },
            {
              label: "Net Revenue",
              value: formatCurrency(netRevenue),
              sub: "After platform fees",
              icon: TrendingUp,
            },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <Card key={stat.label}>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {stat.label}
                  </CardTitle>
                  <Icon className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stat.value}</div>
                  <p className="text-xs text-muted-foreground mt-1">{stat.sub}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Daily Snapshots Table */}
        {snapshots.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Daily Snapshot History</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b">
                    <tr>
                      <th className="text-left pb-2 font-medium">Date</th>
                      <th className="text-right pb-2 font-medium">Tickets Sold</th>
                      <th className="text-right pb-2 font-medium">Checked In</th>
                      <th className="text-right pb-2 font-medium">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {snapshots.map((snap: any) => (
                      <tr key={snap.snapshot_date}>
                        <td className="py-2 text-muted-foreground">{snap.snapshot_date}</td>
                        <td className="py-2 text-right">{snap.tickets_sold}</td>
                        <td className="py-2 text-right">{snap.tickets_checked_in}</td>
                        <td className="py-2 text-right">
                          {formatCurrency(snap.gross_revenue_cents)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {snapshots.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              <TrendingUp className="h-8 w-8 mx-auto mb-2 opacity-40" />
              <p>Analytics snapshots are generated nightly.</p>
              <p className="text-xs mt-1">Check back after your first day of ticket sales.</p>
            </CardContent>
          </Card>
        )}
      </div>
  );
}
