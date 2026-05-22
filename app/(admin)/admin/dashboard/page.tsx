export const dynamic = "force-dynamic";

import { createAdminClient } from "@/lib/supabase/admin";
import { formatCurrency } from "@/lib/utils/currency";
import { Users, Calendar, Building2, TrendingUp, CheckCircle2, Star } from "lucide-react";
import Link from "next/link";

export default async function AdminDashboardPage() {
  const supabase = createAdminClient();

  const [
    { count: totalUsers },
    { count: totalOrgs },
    { count: totalEvents },
    { count: publishedEvents },
    { count: pendingApps },
    { data: revenue },
  ] = await Promise.all([
    supabase.from("profiles").select("*", { count: "exact", head: true }),
    supabase.from("organizations").select("*", { count: "exact", head: true }),
    supabase.from("events").select("*", { count: "exact", head: true }).is("deleted_at", null),
    supabase
      .from("events")
      .select("*", { count: "exact", head: true })
      .eq("status", "published")
      .is("deleted_at", null),
    supabase
      .from("organizer_applications")
      .select("*", { count: "exact", head: true })
      .eq("status", "pending"),
    supabase
      .from("orders")
      .select("total_cents, platform_fee_cents")
      .eq("status", "completed"),
  ]);

  const grossRevenue = (revenue ?? []).reduce((s: number, o: any) => s + o.total_cents, 0);
  const platformRevenue = (revenue ?? []).reduce(
    (s: number, o: any) => s + o.platform_fee_cents,
    0
  );

  const stats = [
    {
      label: "Total Users",
      value: (totalUsers ?? 0).toLocaleString(),
      icon: Users,
      color: "text-primary",
      bg: "bg-primary/10",
    },
    {
      label: "Organizations",
      value: (totalOrgs ?? 0).toLocaleString(),
      icon: Building2,
      color: "text-granite",
      bg: "bg-granite/10",
    },
    {
      label: "Events",
      value: (totalEvents ?? 0).toLocaleString(),
      sub: `${publishedEvents ?? 0} published`,
      icon: Calendar,
      color: "text-amber-500",
      bg: "bg-amber-500/10",
    },
    {
      label: "Platform Revenue",
      value: formatCurrency(platformRevenue),
      sub: `${formatCurrency(grossRevenue)} gross`,
      icon: TrendingUp,
      color: "text-emerald-500",
      bg: "bg-emerald-500/10",
    },
  ];

  return (
    <div className="space-y-8 max-w-6xl">
      {/* Page heading */}
      <div>
        <h1 className="text-xl font-bold text-foreground">Platform Overview</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Live snapshot of your platform
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.label}
              className="rounded-2xl border bg-white dark:bg-zinc-950 p-5 shadow-sm"
            >
              <div className="flex items-center justify-between mb-4">
                <p className="text-sm font-medium text-muted-foreground">{s.label}</p>
                <div className={`h-9 w-9 rounded-xl ${s.bg} flex items-center justify-center`}>
                  <Icon className={`h-4.5 w-4.5 ${s.color}`} />
                </div>
              </div>
              <p className="text-3xl font-black text-foreground tracking-tight">{s.value}</p>
              {s.sub && (
                <p className="text-xs text-muted-foreground mt-1.5">{s.sub}</p>
              )}
            </div>
          );
        })}
      </div>

      {/* Quick actions */}
      <div>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest mb-3">
          Quick Actions
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <QuickAction
            href="/admin/applications"
            title="Review Applications"
            description={
              pendingApps
                ? `${pendingApps} pending application${pendingApps === 1 ? "" : "s"}`
                : "No pending applications"
            }
            icon={CheckCircle2}
            urgent={!!pendingApps}
          />
          <QuickAction
            href="/admin/events"
            title="Featured Events"
            description="Pick which events appear on the landing page"
            icon={Star}
          />
          <QuickAction
            href="/admin/users"
            title="Manage Users"
            description={`${totalUsers ?? 0} registered accounts`}
            icon={Users}
          />
        </div>
      </div>
    </div>
  );
}

function QuickAction({
  href,
  title,
  description,
  icon: Icon,
  urgent,
}: {
  href: string;
  title: string;
  description: string;
  icon: React.ElementType;
  urgent?: boolean;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-4 rounded-2xl border bg-white dark:bg-zinc-950 p-4 shadow-sm hover:border-primary/40 hover:shadow-md transition-all"
    >
      <div
        className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
          urgent
            ? "bg-amber-500/10 text-amber-500 group-hover:bg-amber-500/20"
            : "bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary"
        }`}
      >
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold group-hover:text-primary transition-colors">
          {title}
        </p>
        <p className="text-xs text-muted-foreground truncate">{description}</p>
      </div>
    </Link>
  );
}
