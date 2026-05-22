export const dynamic = "force-dynamic";

import { createAdminClient } from "@/lib/supabase/admin";
import Link from "next/link";
import { formatEventDateRange } from "@/lib/utils/date";
import { ExternalLink, MapPin, Wifi, Star } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { FeaturedToggle } from "@/components/admin/FeaturedToggle";

const STATUS_STYLES: Record<string, string> = {
  published: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  draft:     "bg-zinc-500/10 text-zinc-600 dark:text-zinc-400",
  cancelled: "bg-red-500/10 text-red-600 dark:text-red-400",
  completed: "bg-primary/10 text-primary",
  archived:  "bg-zinc-500/10 text-zinc-500",
};

export default async function AdminEventsPage() {
  const supabase = createAdminClient();

  const { data: events } = await supabase
    .from("events")
    .select("id, title, slug, status, starts_at, ends_at, is_virtual, is_featured, venue_city, organizations(name)")
    .is("deleted_at", null)
    .order("is_featured", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);

  const rows = (events ?? []) as any[];
  const featuredCount = rows.filter((e) => e.is_featured).length;

  return (
    <div className="space-y-6 max-w-6xl">
      <div>
        <h1 className="text-xl font-bold">Events</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {rows.length} total · <span className="inline-flex items-center gap-1"><Star className="h-3 w-3 fill-amber-400 text-amber-400" />{featuredCount} featured on landing page</span>
        </p>
      </div>

      <div className="rounded-2xl border bg-white dark:bg-zinc-950 overflow-hidden shadow-sm">
        <div className="px-5 py-3 border-b bg-amber-50 dark:bg-amber-950/20 flex items-center gap-2 text-sm text-amber-700 dark:text-amber-400">
          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400 shrink-0" />
          Click the star on any published event to feature it on the landing page.
        </div>

        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-zinc-50 dark:bg-zinc-900">
              <th className="px-5 py-3 w-10" />
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Event
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden md:table-cell">
                Organizer
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden lg:table-cell">
                Date
              </th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Status
              </th>
              <th className="px-4 py-3 w-12" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {rows.map((e) => (
              <tr
                key={e.id}
                className={cn(
                  "hover:bg-muted/30 transition-colors group",
                  e.is_featured && "bg-amber-50/50 dark:bg-amber-950/10"
                )}
              >
                {/* Featured star */}
                <td className="px-3 py-3.5 text-center">
                  <FeaturedToggle eventId={e.id} initialFeatured={!!e.is_featured} />
                </td>

                {/* Title */}
                <td className="px-4 py-3.5">
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-foreground truncate max-w-[240px]">{e.title}</p>
                    {e.is_virtual ? (
                      <Wifi className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    ) : e.venue_city ? (
                      <div className="hidden sm:flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                        <MapPin className="h-3 w-3" />
                        {e.venue_city}
                      </div>
                    ) : null}
                  </div>
                </td>

                <td className="px-4 py-3.5 text-muted-foreground hidden md:table-cell">
                  {e.organizations?.name ?? "—"}
                </td>

                <td className="px-4 py-3.5 text-muted-foreground hidden lg:table-cell whitespace-nowrap">
                  {formatEventDateRange(e.starts_at, e.ends_at)}
                </td>

                <td className="px-4 py-3.5">
                  <span
                    className={cn(
                      "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize",
                      STATUS_STYLES[e.status] ?? "bg-zinc-100 text-zinc-600"
                    )}
                  >
                    {e.status}
                  </span>
                </td>

                {/* View public page */}
                <td className="px-4 py-3.5">
                  <div className="flex justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                    <Link
                      href={`/events/${e.slug}`}
                      target="_blank"
                      className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                      title="View public page"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {rows.length === 0 && (
          <div className="text-center py-16 text-muted-foreground text-sm">
            No events found.
          </div>
        )}
      </div>
    </div>
  );
}
