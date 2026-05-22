import { redirect } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/session";
import { Button } from "@/components/ui/button";
import { formatEventDateRange } from "@/lib/utils/date";
import { Plus, Calendar, ExternalLink, Settings2 } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "My Events" };

const STATUS_STYLES: Record<string, string> = {
  published: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  draft:     "bg-zinc-500/10 text-zinc-500",
  cancelled: "bg-red-500/10 text-red-600 dark:text-red-400",
  completed: "bg-primary/10 text-primary",
  archived:  "bg-zinc-500/10 text-zinc-400",
};

export default async function OrganizerEventsPage() {
  const user = await getAuthUser();
  if (!user) redirect("/auth/login");

  const supabase = createClient();

  const { data: membership } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .in("role", ["owner", "admin", "member"])
    .limit(1)
    .single();

  if (!membership) redirect("/organizer/organization/settings");

  const { data: events } = await supabase
    .from("events")
    .select("id, title, slug, status, starts_at, ends_at, cover_image_url, visibility")
    .eq("organization_id", membership.organization_id)
    .is("deleted_at", null)
    .order("starts_at", { ascending: false });

  const rows = events ?? [];

  const published = rows.filter((e) => e.status === "published").length;
  const drafts    = rows.filter((e) => e.status === "draft").length;

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-6xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Events</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {rows.length} total · {published} live · {drafts} draft
          </p>
        </div>
        <Button asChild>
          <Link href="/organizer/events/new">
            <Plus className="mr-2 h-4 w-4" />
            New Event
          </Link>
        </Button>
      </div>

      {rows.length > 0 ? (
        <div className="rounded-2xl border bg-white dark:bg-zinc-950 overflow-hidden shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-zinc-50 dark:bg-zinc-900">
                <th className="text-left px-5 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Event
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden md:table-cell">
                  Date
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Status
                </th>
                <th className="px-4 py-3 w-28" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {rows.map((event) => (
                <tr key={event.id} className="hover:bg-muted/30 transition-colors group">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="relative h-10 w-16 rounded-lg overflow-hidden bg-muted shrink-0">
                        {event.cover_image_url ? (
                          <Image
                            src={event.cover_image_url}
                            alt={event.title}
                            fill
                            className="object-cover"
                            sizes="64px"
                          />
                        ) : (
                          <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-granite/10 flex items-center justify-center">
                            <Calendar className="h-4 w-4 text-primary/40" />
                          </div>
                        )}
                      </div>
                      <p className="font-medium truncate max-w-[240px]">{event.title}</p>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-muted-foreground hidden md:table-cell whitespace-nowrap">
                    {formatEventDateRange(event.starts_at, event.ends_at)}
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={cn(
                        "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize",
                        STATUS_STYLES[event.status] ?? "bg-zinc-100 text-zinc-600"
                      )}
                    >
                      {event.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                      <Link
                        href={`/events/${event.slug}`}
                        target="_blank"
                        className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                        title="View public page"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        href={`/organizer/events/${event.id}`}
                        className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                        title="Manage"
                      >
                        <Settings2 className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-24 rounded-2xl border bg-white dark:bg-zinc-950">
          <div className="h-14 w-14 rounded-2xl bg-muted flex items-center justify-center mb-4">
            <Calendar className="h-7 w-7 text-muted-foreground" />
          </div>
          <p className="font-semibold mb-1">No events yet</p>
          <p className="text-sm text-muted-foreground mb-5">
            Create your first event to get started.
          </p>
          <Button asChild>
            <Link href="/organizer/events/new">
              <Plus className="mr-2 h-4 w-4" />
              Create Event
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}
