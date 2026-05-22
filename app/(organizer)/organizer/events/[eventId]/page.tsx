import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/session";
import { formatCurrency } from "@/lib/utils/currency";
import { cn } from "@/lib/utils/cn";
import { Users, Ticket, TrendingUp, QrCode, BarChart3, ClipboardList, ArrowRight } from "lucide-react";

interface Props {
  params: Promise<{ eventId: string }>;
}

export default async function EventOverviewPage({ params }: Props) {
  const { eventId } = await params;
  const user = await getAuthUser();
  if (!user) redirect("/auth/login");

  const supabase = createClient();

  const { data: event } = await supabase
    .from("events")
    .select("*, organizations(*), ticket_tiers(*)")
    .eq("id", eventId)
    .is("deleted_at", null)
    .single();

  if (!event) notFound();

  const { data: membership } = await supabase
    .from("organization_members")
    .select("role")
    .eq("organization_id", event.organization_id)
    .eq("user_id", user.id)
    .single();

  if (!membership || !["owner", "admin", "member"].includes(membership.role)) {
    redirect("/organizer/dashboard");
  }

  const [{ count: totalTickets }, { count: checkedIn }, { data: revenueData }] =
    await Promise.all([
      supabase.from("tickets").select("*", { count: "exact", head: true }).eq("event_id", eventId).eq("status", "active"),
      supabase.from("tickets").select("*", { count: "exact", head: true }).eq("event_id", eventId).eq("status", "checked_in"),
      supabase.from("orders").select("total_cents").eq("event_id", eventId).eq("status", "completed"),
    ]);

  const totalRevenue = (revenueData ?? []).reduce((s, o) => s + o.total_cents, 0);

  const stats = [
    { label: "Tickets Sold",  value: totalTickets ?? 0,          sub: event.capacity ? `of ${event.capacity}` : "unlimited", icon: Ticket,     color: "text-blue-500",    bg: "bg-blue-500/10"    },
    { label: "Checked In",    value: checkedIn ?? 0,             sub: totalTickets ? `${Math.round(((checkedIn ?? 0) / totalTickets) * 100)}% rate` : "—", icon: Users, color: "text-violet-500", bg: "bg-violet-500/10" },
    { label: "Gross Revenue", value: formatCurrency(totalRevenue), sub: "completed orders",           icon: TrendingUp, color: "text-emerald-500", bg: "bg-emerald-500/10" },
    { label: "Ticket Tiers",  value: event.ticket_tiers?.length ?? 0, sub: "active tiers",           icon: Ticket,     color: "text-amber-500",   bg: "bg-amber-500/10"   },
  ];

  const quickActions = [
    { label: "Registrations", desc: "View all attendees, export CSV",   href: `/organizer/events/${eventId}/registrations`, icon: ClipboardList },
    { label: "Check-In",      desc: "Scan QR codes, track attendance",  href: `/organizer/events/${eventId}/check-in`,      icon: QrCode        },
    { label: "Analytics",     desc: "Revenue charts, attendance stats", href: `/organizer/events/${eventId}/analytics`,     icon: BarChart3     },
  ];

  return (
    <div className="p-6 lg:p-8 space-y-8 max-w-5xl">
      {/* Stat cards */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="rounded-2xl border bg-white dark:bg-zinc-950 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <p className="text-sm font-medium text-muted-foreground">{s.label}</p>
                <div className={`h-9 w-9 rounded-xl ${s.bg} flex items-center justify-center shrink-0`}>
                  <Icon className={`h-4 w-4 ${s.color}`} />
                </div>
              </div>
              <p className="text-3xl font-black tracking-tight">{s.value}</p>
              <p className="text-xs text-muted-foreground mt-1.5">{s.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Ticket tiers */}
      {event.ticket_tiers && event.ticket_tiers.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Ticket Tiers</h2>
            <Link href={`/organizer/events/${eventId}/tickets`} className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors">
              Manage <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="rounded-2xl border bg-white dark:bg-zinc-950 overflow-hidden shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-zinc-50 dark:bg-zinc-900">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Tier</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Price</th>
                  <th className="text-right px-5 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Sold / Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {event.ticket_tiers.map((tier: any) => (
                  <tr key={tier.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-5 py-3.5 font-medium">{tier.name}</td>
                    <td className="px-4 py-3.5 text-muted-foreground">
                      {tier.price === 0 ? <span className="text-emerald-600 font-medium">Free</span> : formatCurrency(tier.price, tier.currency)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <span className="font-semibold">{tier.quantity_sold}</span>
                      <span className="text-muted-foreground"> / {tier.quantity_total ?? "∞"}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Quick actions */}
      <div>
        <h2 className="font-semibold mb-4">Quick Actions</h2>
        <div className="grid sm:grid-cols-3 gap-3">
          {quickActions.map((a) => {
            const Icon = a.icon;
            return (
              <Link key={a.href} href={a.href} className="group flex items-center gap-4 rounded-2xl border bg-white dark:bg-zinc-950 p-4 shadow-sm hover:border-primary/40 hover:shadow-md transition-all">
                <div className="h-10 w-10 rounded-xl bg-muted flex items-center justify-center shrink-0 group-hover:bg-primary/10 transition-colors">
                  <Icon className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-sm group-hover:text-primary transition-colors">{a.label}</p>
                  <p className="text-xs text-muted-foreground truncate">{a.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
