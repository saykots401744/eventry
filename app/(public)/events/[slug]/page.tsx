import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { formatEventDateRange } from "@/lib/utils/date";
import { formatCurrency } from "@/lib/utils/currency";
import {
  Calendar,
  MapPin,
  Wifi,
  Clock,
  Users,
  ExternalLink,
  Share2,
  Download,
} from "lucide-react";
import type { Event, TicketTier } from "@/lib/supabase/types";

export const revalidate = 60;

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const supabase = createClient();
  const { data: event } = await supabase
    .from("events")
    .select("title, short_description, seo_title, seo_description, cover_image_url")
    .eq("slug", slug)
    .is("deleted_at", null)
    .single();

  if (!event) return { title: "Event Not Found" };

  return {
    title: event.seo_title || event.title,
    description: event.seo_description || event.short_description || undefined,
    openGraph: {
      title: event.title,
      description: event.short_description || undefined,
      images: event.cover_image_url
        ? [{ url: event.cover_image_url, width: 1200, height: 630 }]
        : [],
      type: "website",
    },
    twitter: { card: "summary_large_image" },
  };
}

export default async function EventDetailPage({ params }: Props) {
  const { slug } = await params;
  const supabase = createClient();

  const { data: event } = await supabase
    .from("events")
    .select(
      `
      *,
      organizations(id, name, logo_url, website_url),
      ticket_tiers(*),
      speakers(*)
    `
    )
    .eq("slug", slug)
    .eq("status", "published")
    .is("deleted_at", null)
    .single();

  if (!event) notFound();

  const tiers = (event.ticket_tiers || []) as TicketTier[];
  const visibleTiers = tiers.filter((t) => t.is_visible).sort((a, b) => a.sort_order - b.sort_order);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.title,
    description: event.short_description,
    startDate: event.starts_at,
    endDate: event.ends_at,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: event.is_virtual
      ? "https://schema.org/OnlineEventAttendanceMode"
      : "https://schema.org/OfflineEventAttendanceMode",
    location: event.is_virtual
      ? { "@type": "VirtualLocation", url: event.virtual_url }
      : {
          "@type": "Place",
          name: event.venue_name,
          address: {
            "@type": "PostalAddress",
            streetAddress: event.venue_address,
            addressLocality: event.venue_city,
            addressRegion: event.venue_state,
            addressCountry: event.venue_country,
          },
        },
    organizer: {
      "@type": "Organization",
      name: event.organizations?.name,
    },
    offers: visibleTiers.map((t) => ({
      "@type": "Offer",
      name: t.name,
      price: t.price / 100,
      priceCurrency: t.currency.toUpperCase(),
      availability:
        t.availability_status === "sold_out"
          ? "https://schema.org/SoldOut"
          : "https://schema.org/InStock",
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="container py-10 max-w-5xl">
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">
            {/* Hero */}
            <div className="space-y-4">
              {event.cover_image_url && (
                <div className="relative h-72 rounded-xl overflow-hidden">
                  <Image
                    src={event.cover_image_url}
                    alt={event.title}
                    fill
                    className="object-cover"
                    priority
                  />
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {event.tags?.map((tag: string) => (
                  <Badge key={tag} variant="outline">
                    {tag}
                  </Badge>
                ))}
                {event.is_virtual && (
                  <Badge variant="secondary">
                    <Wifi className="h-3 w-3 mr-1" /> Virtual
                  </Badge>
                )}
              </div>

              <h1 className="text-3xl md:text-4xl font-bold">{event.title}</h1>

              {event.organizations && (
                <p className="text-muted-foreground">
                  Hosted by{" "}
                  <span className="font-medium text-foreground">{event.organizations.name}</span>
                </p>
              )}
            </div>

            <Separator />

            {/* Date, Location */}
            <div className="grid sm:grid-cols-2 gap-6">
              <div className="flex gap-3">
                <Calendar className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium">Date & Time</p>
                  <p className="text-muted-foreground text-sm mt-0.5">
                    {formatEventDateRange(event.starts_at, event.ends_at)}
                  </p>
                  <p className="text-xs text-muted-foreground">{event.timezone}</p>
                </div>
              </div>

              {event.is_virtual ? (
                <div className="flex gap-3">
                  <Wifi className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium">Virtual Event</p>
                    <p className="text-muted-foreground text-sm mt-0.5">
                      {event.virtual_platform || "Online"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Link provided after registration
                    </p>
                  </div>
                </div>
              ) : (
                event.venue_name && (
                  <div className="flex gap-3">
                    <MapPin className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium">{event.venue_name}</p>
                      <p className="text-muted-foreground text-sm mt-0.5">
                        {[event.venue_address, event.venue_city, event.venue_state]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                    </div>
                  </div>
                )
              )}
            </div>

            {/* Description */}
            {event.description && (
              <>
                <Separator />
                <div>
                  <h2 className="text-xl font-semibold mb-4">About this event</h2>
                  <div
                    className="prose prose-sm max-w-none text-muted-foreground"
                    dangerouslySetInnerHTML={{ __html: event.description }}
                  />
                </div>
              </>
            )}

            {/* Speakers */}
            {event.speakers && event.speakers.length > 0 && (
              <>
                <Separator />
                <div>
                  <h2 className="text-xl font-semibold mb-4">Speakers</h2>
                  <div className="grid sm:grid-cols-2 gap-4">
                    {event.speakers.map((speaker: any) => (
                      <div key={speaker.id} className="flex gap-3 p-4 rounded-lg border">
                        <div className="h-12 w-12 rounded-full bg-muted overflow-hidden shrink-0">
                          {speaker.avatar_url && (
                            <Image
                              src={speaker.avatar_url}
                              alt={speaker.name}
                              width={48}
                              height={48}
                              className="object-cover"
                            />
                          )}
                        </div>
                        <div>
                          <p className="font-medium">{speaker.name}</p>
                          {speaker.title && (
                            <p className="text-sm text-muted-foreground">{speaker.title}</p>
                          )}
                          {speaker.company && (
                            <p className="text-xs text-muted-foreground">{speaker.company}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Sidebar — Ticket Selection */}
          <div className="space-y-4">
            <div className="sticky top-24 rounded-xl border bg-card p-6 space-y-4 shadow-sm">
              <h2 className="font-semibold text-lg">Register</h2>

              {visibleTiers.length > 0 ? (
                <div className="space-y-3">
                  {visibleTiers.map((tier) => (
                    <div key={tier.id} className="p-3 rounded-lg border bg-background">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-sm">{tier.name}</span>
                        <span className="font-semibold text-sm">
                          {tier.price === 0 ? "Free" : formatCurrency(tier.price, tier.currency)}
                        </span>
                      </div>
                      {tier.description && (
                        <p className="text-xs text-muted-foreground mt-1">{tier.description}</p>
                      )}
                      {tier.availability_status === "sold_out" && (
                        <Badge variant="secondary" className="mt-2 text-xs">
                          Sold Out
                        </Badge>
                      )}
                      {tier.availability_status === "low_stock" && (
                        <Badge variant="warning" className="mt-2 text-xs">
                          Few left
                        </Badge>
                      )}
                    </div>
                  ))}

                  <Button className="w-full" size="lg" asChild>
                    <Link href={`/events/${event.slug}/register`}>Get Tickets</Link>
                  </Button>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No tickets available yet.</p>
              )}

              <Separator />

              {/* Add to Calendar */}
              <a
                href={`/api/calendar/${event.id}`}
                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                <Download className="h-4 w-4" />
                Add to Calendar (.ics)
              </a>

              {event.capacity && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Users className="h-4 w-4" />
                  <span>Capacity: {event.capacity.toLocaleString()}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
