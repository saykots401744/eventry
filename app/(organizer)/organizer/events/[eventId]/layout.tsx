export const dynamic = "force-dynamic";

import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/session";
import { EventTabNav } from "@/components/organizer/EventTabNav";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ExternalLink, Edit } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { redirect } from "next/navigation";

const STATUS_STYLES: Record<string, string> = {
  published: "bg-emerald-500/10 text-emerald-600",
  draft:     "bg-zinc-500/10 text-zinc-500",
  cancelled: "bg-red-500/10 text-red-600",
  completed: "bg-blue-500/10 text-blue-600",
};

interface Props {
  children: React.ReactNode;
  params: Promise<{ eventId: string }>;
}

export default async function EventLayout({ children, params }: Props) {
  const { eventId } = await params;

  const user = await getAuthUser();
  if (!user) redirect("/auth/login");

  const supabase = createClient();
  const { data: event } = await supabase
    .from("events")
    .select("id, title, slug, status")
    .eq("id", eventId)
    .is("deleted_at", null)
    .single();

  if (!event) return <>{children}</>;

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Event header */}
      <div className="bg-white dark:bg-zinc-950 border-b shrink-0">
        <div className="px-6 lg:px-8 pt-5 pb-0">
          <div className="flex items-center justify-between gap-4 mb-4 flex-wrap">
            <div className="flex items-center gap-3 flex-wrap min-w-0">
              <h1 className="text-lg font-bold truncate">{event.title}</h1>
              <span
                className={cn(
                  "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize shrink-0",
                  STATUS_STYLES[event.status] ?? "bg-zinc-100 text-zinc-600"
                )}
              >
                {event.status}
              </span>
            </div>
            <div className="flex gap-2 shrink-0">
              <Button variant="outline" size="sm" asChild>
                <Link href={`/events/${event.slug}`} target="_blank">
                  <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                  View
                </Link>
              </Button>
              <Button size="sm" asChild>
                <Link href={`/organizer/events/${eventId}/edit`}>
                  <Edit className="h-3.5 w-3.5 mr-1.5" />
                  Edit
                </Link>
              </Button>
            </div>
          </div>

          <EventTabNav eventId={eventId} />
        </div>
      </div>

      {/* Page content */}
      <div className="flex-1 overflow-auto bg-zinc-50 dark:bg-zinc-900">
        {children}
      </div>
    </div>
  );
}
