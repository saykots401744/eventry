import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/session";
import { Card, CardContent } from "@/components/ui/card";
import { formatEventDateRange } from "@/lib/utils/date";
import { Calendar } from "lucide-react";

export default async function CheckInEventSelectPage() {
  const user = await getAuthUser();
  if (!user) redirect("/auth/login");

  const supabase = createClient();

  const { data: membership } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .limit(1)
    .single();

  if (!membership) redirect("/auth/login");

  const { data: events } = await supabase
    .from("events")
    .select("id, title, slug, starts_at, ends_at, status")
    .eq("organization_id", membership.organization_id)
    .eq("status", "published")
    .gte("ends_at", new Date().toISOString())
    .order("starts_at", { ascending: true })
    .limit(20);

  return (
    <div className="container py-8 max-w-lg">
      <h1 className="text-xl font-bold mb-6">Select Event to Check In</h1>
      {events && events.length > 0 ? (
        <div className="space-y-3">
          {events.map((event) => (
            <Link key={event.id} href={`/staff/checkin/${event.id}`}>
              <Card className="hover:border-primary transition-colors">
                <CardContent className="flex items-center gap-4 p-4">
                  <Calendar className="h-5 w-5 text-primary shrink-0" />
                  <div>
                    <p className="font-medium">{event.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatEventDateRange(event.starts_at, event.ends_at)}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 text-muted-foreground">
          <p>No upcoming published events found.</p>
        </div>
      )}
    </div>
  );
}
