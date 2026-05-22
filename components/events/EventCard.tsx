"use client";

import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { Calendar, MapPin, Wifi, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatEventDateRange } from "@/lib/utils/date";
import { formatCurrency } from "@/lib/utils/currency";
import type { Event } from "@/lib/supabase/types";

interface EventCardProps {
  event: Event & {
    organizations?: { name: string; logo_url: string | null };
    ticket_tiers?: { price: number }[];
  };
  index?: number;
}

export function EventCard({ event, index = 0 }: EventCardProps) {
  const minPrice = event.ticket_tiers?.length
    ? Math.min(...event.ticket_tiers.map((t) => t.price))
    : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: Math.min(index, 5) * 0.04, ease: [0.22, 1, 0.36, 1] }}
    >
      <Link href={`/events/${event.slug}`} className="block h-full group">
        <div className="rounded-2xl border bg-card overflow-hidden h-full flex flex-col shadow-sm transition-all duration-300 group-hover:shadow-xl group-hover:-translate-y-1">
          {/* Cover Image */}
          <div className="relative h-56 bg-muted overflow-hidden">
            {event.cover_image_url ? (
              <Image
                src={event.cover_image_url}
                alt={event.title}
                fill
                className="object-cover transition-transform duration-500 group-hover:scale-110"
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-primary/30 via-primary/10 to-violet-500/20 flex items-center justify-center">
                <Calendar className="h-14 w-14 text-primary/30" />
              </div>
            )}

            {/* Gradient overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

            <div className="absolute top-3 left-3 flex gap-2">
              {event.is_featured && (
                <Badge className="bg-amber-500 hover:bg-amber-500 text-white border-0 shadow-md">
                  <Sparkles className="h-3 w-3 mr-1" /> Featured
                </Badge>
              )}
            </div>
            {event.is_virtual && (
              <div className="absolute top-3 right-3">
                <Badge variant="secondary" className="shadow-md backdrop-blur-sm bg-white/80 text-foreground">
                  <Wifi className="h-3 w-3 mr-1" /> Virtual
                </Badge>
              </div>
            )}
          </div>

          <div className="flex flex-col flex-1 gap-3 p-4">
            {event.organizations && (
              <div className="flex items-center gap-2">
                {event.organizations.logo_url ? (
                  <Image
                    src={event.organizations.logo_url}
                    alt={event.organizations.name}
                    width={14}
                    height={14}
                    className="rounded-sm object-cover"
                  />
                ) : null}
                <p className="text-xs text-muted-foreground/70 font-medium uppercase tracking-wide">
                  {event.organizations.name}
                </p>
              </div>
            )}

            <h3 className="font-semibold text-base leading-tight line-clamp-2 group-hover:text-primary transition-colors">
              {event.title}
            </h3>

            {event.short_description && (
              <p className="text-sm text-muted-foreground line-clamp-2">
                {event.short_description}
              </p>
            )}

            <div className="flex flex-col gap-1.5 text-sm text-muted-foreground mt-auto">
              <div className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-primary/60" />
                <span>{formatEventDateRange(event.starts_at, event.ends_at)}</span>
              </div>

              {!event.is_virtual && event.venue_city && (
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-primary/60" />
                  <span>
                    {event.venue_city}
                    {event.venue_state ? `, ${event.venue_state}` : ""}
                  </span>
                </div>
              )}
            </div>

            <div className="pt-3 border-t">
              {minPrice === null ? (
                <span className="text-sm text-muted-foreground">—</span>
              ) : minPrice === 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 text-emerald-600 px-3 py-1 text-xs font-bold">
                  Free
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-bold">
                  From {formatCurrency(minPrice)}
                </span>
              )}
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
