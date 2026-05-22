export const revalidate = 60;

import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import type { Event } from "@/lib/supabase/types";
import { ArrowRight, Calendar, MapPin, Ticket } from "lucide-react";
import { OrganizerCTA } from "@/components/landing/OrganizerCTA";
import { formatEventDateRange } from "@/lib/utils/date";
import { formatCurrency } from "@/lib/utils/currency";

type EventRow = Event & {
  organizations: { name: string; logo_url: string | null };
  ticket_tiers: { price: number }[];
};

function minTicketPrice(tiers?: { price: number }[]) {
  return tiers?.length ? Math.min(...tiers.map((t) => t.price)) : null;
}

export default async function HomePage() {
  const supabase = createClient();

  const [{ data: featuredData }, { data: allEvents }] = await Promise.all([
    supabase
      .from("events")
      .select("*, organizations(name, logo_url), ticket_tiers(price)")
      .eq("status", "published")
      .eq("is_featured", true)
      .is("deleted_at", null)
      .gte("ends_at", new Date().toISOString())
      .order("starts_at", { ascending: true })
      .limit(1),

    supabase
      .from("events")
      .select("*, organizations(name, logo_url), ticket_tiers(price)")
      .eq("status", "published")
      .is("deleted_at", null)
      .gte("ends_at", new Date().toISOString())
      .order("is_featured", { ascending: false })
      .order("starts_at", { ascending: true })
      .limit(12),
  ]);

  const featured = (featuredData?.[0] as EventRow) ?? null;
  const events = (allEvents as EventRow[]) ?? [];

  return (
    <div className="bg-background">

      {/* ── HERO ─────────────────────────────────────────── */}
      <section className="bg-[#0b0d17] py-5">
        <div className="container">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3" style={{ height: "clamp(380px, 48vh, 480px)" }}>

            {/* Left — featured event */}
            <div className="md:col-span-3 relative rounded-2xl overflow-hidden bg-zinc-900 flex flex-col justify-end">
              {featured?.cover_image_url ? (
                <Image
                  src={featured.cover_image_url}
                  alt={featured.title}
                  fill
                  priority
                  className="object-cover"
                  sizes="(max-width: 768px) 100vw, 60vw"
                />
              ) : (
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "radial-gradient(ellipse at 30% 60%, hsl(239 84% 67% / 0.35) 0%, transparent 65%), #0f1020",
                  }}
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />

              <div className="relative z-10 p-7">
                {featured ? (
                  <>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary/80 text-white text-xs font-semibold mb-3">
                      <Ticket className="h-3 w-3" /> Featured
                    </span>
                    <h1 className="text-3xl md:text-4xl font-black text-white leading-tight tracking-tight mb-2">
                      {featured.title}
                    </h1>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-white/55 text-sm mb-5">
                      <span className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 shrink-0" />
                        {formatEventDateRange(featured.starts_at, featured.ends_at)}
                      </span>
                      {!featured.is_virtual && featured.venue_city && (
                        <span className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          {featured.venue_city}
                          {featured.venue_state ? `, ${featured.venue_state}` : ""}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-4">
                      <Button asChild size="lg" className="font-bold">
                        <Link href={`/events/${featured.slug}`}>Get Tickets</Link>
                      </Button>
                      {(() => {
                        const p = minTicketPrice(featured.ticket_tiers);
                        return p !== null ? (
                          <span className="text-white/50 text-sm">
                            {p === 0 ? "Free entry" : `From ${formatCurrency(p)}`}
                          </span>
                        ) : null;
                      })()}
                    </div>
                  </>
                ) : (
                  <>
                    <h1 className="text-4xl font-black text-white mb-2 tracking-tight">
                      Find Your Next<br />Experience
                    </h1>
                    <p className="text-white/55 mb-5">Concerts, festivals, workshops and more.</p>
                    <Button asChild size="lg" className="font-bold">
                      <Link href="/events">Browse Events</Link>
                    </Button>
                  </>
                )}
              </div>
            </div>

            {/* Right — explore card */}
            <div
              className="md:col-span-2 relative rounded-2xl overflow-hidden flex flex-col justify-between p-7"
              style={{
                background: "linear-gradient(145deg, #5b8266 0%, #3e6259 55%, #212922 100%)",
              }}
            >
              <div
                aria-hidden
                className="absolute inset-0 opacity-[0.07]"
                style={{
                  backgroundImage:
                    "radial-gradient(circle, rgba(255,255,255,0.8) 1px, transparent 1px)",
                  backgroundSize: "22px 22px",
                }}
              />
              <div className="relative z-10 flex flex-col h-full justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-8">
                    <div className="h-7 w-7 rounded-lg bg-white/20 flex items-center justify-center">
                      <Ticket className="h-3.5 w-3.5 text-white" />
                    </div>
                    <span className="text-white/60 text-sm font-semibold tracking-wider">Eventry</span>
                  </div>
                  <p className="text-white/50 text-[11px] font-semibold uppercase tracking-widest mb-2">
                    Your next adventure
                  </p>
                  <h2 className="text-2xl md:text-3xl font-black text-white leading-tight">
                    Explore Your<br />Next Event Pass
                  </h2>
                  <p className="text-white/55 text-sm mt-3 leading-relaxed">
                    Discover events and connect with people who share your passion.
                  </p>
                </div>
                <div>
                  <p className="text-white/40 text-xs font-medium mb-3 uppercase tracking-widest">
                    Find Your Tribe
                  </p>
                  <Button
                    asChild
                    className="w-full bg-white text-pine-teal hover:bg-white/90 font-bold"
                  >
                    <Link href="/events">
                      Browse Events <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── EXPLORE UPCOMING ─────────────────────────────── */}
      <section className="py-10 bg-background">
        <div className="container">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xl font-bold">Explore Upcoming!</h2>
            <Link
              href="/events"
              className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
            >
              See all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {events.length > 0 ? (
            <div className="flex gap-4 overflow-x-auto pb-2 [&::-webkit-scrollbar]:hidden [scrollbar-width:none]">
              {events.slice(0, 10).map((event) => {
                const price = minTicketPrice(event.ticket_tiers);
                return (
                  <Link
                    key={event.id}
                    href={`/events/${event.slug}`}
                    className="group shrink-0 w-[200px] rounded-xl overflow-hidden bg-zinc-100 dark:bg-zinc-900 block border border-border/50 hover:border-primary/30 transition-colors"
                  >
                    <div className="relative h-[112px] bg-muted overflow-hidden">
                      {event.cover_image_url ? (
                        <Image
                          src={event.cover_image_url}
                          alt={event.title}
                          fill
                          className="object-cover transition-transform duration-300 group-hover:scale-105"
                          sizes="200px"
                        />
                      ) : (
                        <div className="absolute inset-0 bg-gradient-to-br from-primary/30 to-violet-500/20" />
                      )}
                      {price === 0 && (
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-bold">
                          FREE
                        </span>
                      )}
                    </div>
                    <div className="p-3">
                      <p className="text-sm font-semibold line-clamp-1 group-hover:text-primary transition-colors">
                        {event.title}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                        {event.venue_city ? `${event.venue_city} · ` : ""}
                        {new Date(event.starts_at).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })}
                      </p>
                      {price !== null && price > 0 && (
                        <p className="text-xs font-bold text-primary mt-1">
                          {formatCurrency(price)}
                        </p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm py-8 text-center">
              No upcoming events yet.
            </p>
          )}
        </div>
      </section>

      {/* ── FLAGSHIP / DON'T MISS ────────────────────────── */}
      {events.length > 0 && (
        <section className="py-10 bg-muted/40 border-t">
          <div className="container">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-xl font-bold">Don&apos;t Miss These</h2>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Hand-picked events worth your time
                </p>
              </div>
              <Link
                href="/events"
                className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Large card */}
              {events[0] && (
                <Link
                  href={`/events/${events[0].slug}`}
                  className="group relative rounded-2xl overflow-hidden bg-zinc-900 md:row-span-2 block"
                  style={{ minHeight: 320 }}
                >
                  {events[0].cover_image_url ? (
                    <Image
                      src={events[0].cover_image_url}
                      alt={events[0].title}
                      fill
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                      sizes="(max-width: 768px) 100vw, 50vw"
                    />
                  ) : (
                    <div className="absolute inset-0 bg-gradient-to-br from-amber-500/30 to-orange-600/20" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                  <div className="absolute bottom-0 p-6 z-10">
                    <p className="text-white/60 text-xs font-semibold uppercase tracking-widest mb-2">
                      {events[0].organizations?.name ?? "Upcoming"}
                    </p>
                    <h3 className="text-2xl font-black text-white leading-tight mb-2">
                      {events[0].title}
                    </h3>
                    <p className="text-white/55 text-sm mb-4">
                      {events[0].venue_city ? `${events[0].venue_city} · ` : ""}
                      {new Date(events[0].starts_at).toLocaleDateString("en-US", {
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                    <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-zinc-900 text-sm font-bold group-hover:bg-primary group-hover:text-white transition-colors">
                      Get Tickets <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              )}

              {/* Two smaller cards */}
              {events.slice(1, 3).map((event) => (
                <Link
                  key={event.id}
                  href={`/events/${event.slug}`}
                  className="group relative rounded-2xl overflow-hidden bg-zinc-900 block h-[155px]"
                >
                  {event.cover_image_url ? (
                    <Image
                      src={event.cover_image_url}
                      alt={event.title}
                      fill
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                      sizes="(max-width: 768px) 100vw, 25vw"
                    />
                  ) : (
                    <div className="absolute inset-0 bg-gradient-to-br from-primary/30 to-violet-500/20" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                  <div className="absolute bottom-0 p-4 z-10">
                    <p className="text-sm font-bold text-white line-clamp-1">{event.title}</p>
                    <p className="text-xs text-white/55 mt-0.5">
                      {event.venue_city ? `${event.venue_city} · ` : ""}
                      {new Date(event.starts_at).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── ORGANIZER STRIP ──────────────────────────────── */}
      <section className="border-t py-10 bg-background">
        <div className="container">
          <OrganizerCTA />
        </div>
      </section>
    </div>
  );
}
