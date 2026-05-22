import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import ical from "ical-generator";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const supabase = createClient();

  const { data: event } = await supabase
    .from("events")
    .select("*")
    .eq("id", eventId)
    .eq("status", "published")
    .is("deleted_at", null)
    .single();

  if (!event) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  const calendar = ical({ name: "Eventry" });

  const calEvent = calendar.createEvent({
    start: new Date(event.starts_at),
    end: new Date(event.ends_at),
    summary: event.title,
    description: event.short_description || event.description || undefined,
    timezone: event.timezone,
  });

  if (event.is_virtual && event.virtual_url) {
    calEvent.url(event.virtual_url);
    calEvent.location("Online");
  } else if (event.venue_name) {
    calEvent.location(
      [event.venue_name, event.venue_address, event.venue_city, event.venue_state]
        .filter(Boolean)
        .join(", ")
    );
  }

  const slug = event.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .substring(0, 50);

  return new NextResponse(calendar.toString(), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}.ics"`,
      "Cache-Control": "no-cache",
    },
  });
}
