import { redirect } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/session";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils/currency";
import { formatEventDateRange } from "@/lib/utils/date";
import { Plus, Calendar, Users, DollarSign, TrendingUp, ArrowRight, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Organizer Dashboard" };

const STATUS_STYLES: Record<string, string> = {
  published: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  draft:     "bg-zinc-500/10 text-zinc-500",
  cancelled: "bg-red-500/10 text-red-600 dark:text-red-400",
  completed: "bg-primary/10 text-primary",
  archived:  "bg-zinc-500/10 text-zinc-400",
};

export default async function OrganizerDashboard() {
  const user = await getAuthUser();
  if (!user) redirect("/auth/login");

  const supabase = createClient();

  const { data: membership } = await supabase
    .from("organization_members")
    .select("*, organizations(*)")
    .eq("user_id", user.id)
    .in("role", ["owner", "admin", "member"])
    .limit(1)
    .single();

  if (!membership) {
    return (
      <div className="flex items-center justify-center h-full p-8">
        <div className="text-center max-w-sm space-y-4">
          <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
            <Calendar className="h-8 w-8 text-primary" />
          </div>
          <h2 className="text-xl font-bold">Welcome to Eventry</h2>
          <p className="text-muted-foreground text-sm">Create your organization to start hosting events.</p>
          <Button asChild>
            <Link href="/organizer/organization/settings">Create Organization</Link>
          </Button>
        </div>
      </div>
    );
  }

  const orgId = membership.organization_id;

  const [eventsRes, statsRes, registrationsRes] = await Promise.all([
    supabase
      .from("events")
      .select("id, title, slug, status, starts_at, ends_at, cover_image_url")
      .eq("organization_id", orgId)
      .is("deleted_at", null)
      .order("starts_at", { ascending: false })
      .limit(5),
    supabase
      .from("orders")
      .select("total_cents, status, events!inner(organization_id)")
      .eq("events.organization_id", orgId)
      .eq("status", "completed"),
    supabase
      .from("tickets")
      .select("id, events!inner(organization_id)", { count: "exact", head: true })
      .eq("events.organization_id", orgId)
      .eq("status", "active"),
  ]);

  const events = eventsRes.data ?? [];
  const totalRevenue = (statsRes.data ?? []).reduce((s, o: any) => s + o.total_cents, 0);
  const publishedCount = events.filter((e) => e.status === "published").length;

  const stats = [
    { label: "Total Events",    value: events.length,                    icon: Calendar,   color: "text-primary",     bg: "bg-primary/10"     },
    { label: "Registrations",   value: registrationsRes.count ?? 0,     icon: Users,      color: "text-granite",     bg: "bg-granite/10"     },
    { label: "Gross Revenue",   value: formatCurrency(totalRevenue),     icon: DollarSign, color: "text-emerald-500", bg: "bg-emerald-500/10" },
    { label: "Live Events",     value: publishedCount,                   icon: TrendingUp, color: "text-amber-500",   bg: "bg-amber-500/10"   },
  ];

  return (
    <div className="p-6 lg:p-8 space-y-8 max-w-6xl">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">{membership.organizations?.name}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Your event management hub</p>
        </div>
        <Button asChild>
          <Link href="/organizer/events/new">
            <Plus className="mr-2 h-4 w-4" />
            New Event
          </Link>
        </Button>
      </div>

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
            </div>
          );
        })}
      </div>

      {/* Recent Events */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold">Recent Events</h2>
          <Link
            href="/organizer/events"
            className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
          >
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {events.length > 0 ? (
          <div className="rounded-2xl border bg-white dark:bg-zinc-950 overflow-hidden shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-zinc-50 dark:bg-zinc-900">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Event</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden md:table-cell">Date</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3 w-24" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {events.map((event) => (
                  <tr key={event.id} className="hover:bg-muted/30 transition-colors group">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="relative h-9 w-14 rounded-lg overflow-hidden bg-muted shrink-0">
                          {event.cover_image_url ? (
                            <Image src={event.cover_image_url} alt={event.title} fill className="object-cover" sizes="56px" />
                          ) : (
                            <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-granite/10" />
                          )}
                        </div>
                        <p className="font-medium truncate max-w-[220px]">{event.title}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-muted-foreground hidden md:table-cell whitespace-nowrap">
                      {formatEventDateRange(event.starts_at, event.ends_at)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={cn("inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize", STATUS_STYLES[event.status] ?? "bg-zinc-100 text-zinc-600")}>
                        {event.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                        <Link
                          href={`/events/${event.slug}`}
                          target="_blank"
                          className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                        <Link href={`/organizer/events/${event.id}`}>
                          <Button size="sm" variant="outline" className="h-7 text-xs">Manage</Button>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 rounded-2xl border bg-white dark:bg-zinc-950">
            <div className="h-14 w-14 rounded-2xl bg-muted flex items-center justify-center mb-4">
              <Calendar className="h-7 w-7 text-muted-foreground" />
            </div>
            <p className="font-semibold mb-1">No events yet</p>
            <p className="text-sm text-muted-foreground mb-5">Create your first event to get started.</p>
            <Button asChild>
              <Link href="/organizer/events/new">
                <Plus className="mr-2 h-4 w-4" />
                Create Event
              </Link>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
