import Link from "next/link";
import Image from "next/image";
import { Search, Calendar, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatEventDateRange } from "@/lib/utils/date";
import { formatCurrency } from "@/lib/utils/currency";
import type { Event } from "@/lib/supabase/types";

interface FeaturedHeroProps {
  event: Event & {
    organizations?: { name: string; logo_url: string | null };
    ticket_tiers?: { price: number }[];
  };
}

export function FeaturedHero({ event }: FeaturedHeroProps) {
  const minPrice = event.ticket_tiers?.length
    ? Math.min(...event.ticket_tiers.map((t) => t.price))
    : null;

  return (
    <section className="relative h-[78vh] min-h-[500px] max-h-[720px] overflow-hidden">
      {event.cover_image_url ? (
        <Image
          src={event.cover_image_url}
          alt={event.title}
          fill
          priority
          className="object-cover"
          sizes="100vw"
        />
      ) : (
        <div className="absolute inset-0 bg-[#0b0d17]" />
      )}

      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/5" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/40 to-transparent" />

      {/* Search bar */}
      <div className="absolute top-6 left-0 right-0 z-10">
        <div className="container">
          <form
            action="/events"
            method="GET"
            className="max-w-md mx-auto flex items-center bg-black/30 border border-white/15 rounded-2xl p-1 backdrop-blur-md"
          >
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40 pointer-events-none" />
              <input
                name="q"
                type="search"
                placeholder="Search events…"
                className="w-full h-10 pl-10 pr-3 bg-transparent text-white placeholder:text-white/35 text-sm focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="h-10 px-5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors shrink-0"
            >
              Search
            </button>
          </form>
        </div>
      </div>

      {/* Event info */}
      <div className="absolute bottom-0 left-0 right-0 z-10 pb-10">
        <div className="container">
          <Badge className="mb-3 bg-primary text-white border-0 text-xs">Featured</Badge>
          <h1 className="text-3xl md:text-5xl font-black text-white mb-3 max-w-2xl leading-tight tracking-tight">
            {event.title}
          </h1>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-white/60 text-sm mb-6">
            <span className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0" />
              {formatEventDateRange(event.starts_at, event.ends_at)}
            </span>
            {!event.is_virtual && event.venue_city && (
              <span className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                {event.venue_city}
                {event.venue_state ? `, ${event.venue_state}` : ""}
              </span>
            )}
          </div>
          <div className="flex items-center gap-4">
            <Button size="lg" asChild className="font-bold">
              <Link href={`/events/${event.slug}`}>Get Tickets</Link>
            </Button>
            {minPrice !== null && (
              <span className="text-white/50 text-sm">
                {minPrice === 0 ? "Free entry" : `From ${formatCurrency(minPrice)}`}
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
