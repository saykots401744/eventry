export const revalidate = 30;

import { createClient } from "@/lib/supabase/server";
import { EventCard } from "@/components/events/EventCard";
import { Input } from "@/components/ui/input";
import type { Event } from "@/lib/supabase/types";
import type { Metadata } from "next";
import { Search, SlidersHorizontal } from "lucide-react";

export const metadata: Metadata = {
  title: "Browse Events",
  description: "Discover upcoming events near you and around the world.",
};

interface SearchParams {
  q?: string;
  city?: string;
  virtual?: string;
}

export default async function EventsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { q, city, virtual: virtualOnly } = await searchParams;
  const supabase = createClient();

  let query = supabase
    .from("events")
    .select("*, organizations(name, logo_url), ticket_tiers(price)")
    .eq("status", "published")
    .is("deleted_at", null)
    .gte("ends_at", new Date().toISOString())
    .order("starts_at", { ascending: true });

  if (q) query = query.ilike("title", `%${q}%`);
  if (city) query = query.ilike("venue_city", `%${city}%`);
  if (virtualOnly === "true") query = query.eq("is_virtual", true);

  const { data } = await query.limit(24);
  const events = data ?? [];

  return (
    <div>
      {/* Page header */}
      <div className="border-b py-8 bg-background">
        <div className="container">
          <h1 className="text-2xl font-bold mb-1">Browse Events</h1>
          <p className="text-muted-foreground text-sm">
            Discover {events.length} upcoming events
          </p>
        </div>
      </div>

      <div className="container py-10">
        {/* Search / filter bar */}
        <form className="flex gap-3 mb-8 flex-wrap items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              name="q"
              placeholder="Search events..."
              defaultValue={q}
              className="pl-9 focus-visible:ring-1"
            />
          </div>
          <div className="min-w-[140px]">
            <Input
              name="city"
              placeholder="City"
              defaultValue={city}
              className="focus-visible:ring-1"
            />
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer select-none px-1">
            <input
              type="checkbox"
              name="virtual"
              value="true"
              defaultChecked={virtualOnly === "true"}
              className="h-4 w-4 rounded border-input accent-primary"
            />
            Virtual only
          </label>
          <button
            type="submit"
            className="flex items-center gap-2 px-5 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Search
          </button>
        </form>

        {events.length > 0 ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((event, i) => (
              <EventCard
                key={event.id}
                index={i}
                event={
                  event as Event & {
                    organizations: { name: string; logo_url: string | null };
                    ticket_tiers: { price: number }[];
                  }
                }
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-24">
            <div className="inline-flex rounded-full bg-muted p-6 mb-4">
              <Search className="h-8 w-8 text-muted-foreground" />
            </div>
            <p className="text-xl font-semibold mb-2">No events found</p>
            <p className="text-muted-foreground">
              Try adjusting your search or check back later.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
