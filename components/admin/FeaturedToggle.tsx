"use client";

import { useState } from "react";
import { Star, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export function FeaturedToggle({
  eventId,
  initialFeatured,
}: {
  eventId: string;
  initialFeatured: boolean;
}) {
  const [featured, setFeatured] = useState(initialFeatured);
  const [loading, setLoading] = useState(false);

  async function toggle() {
    setLoading(true);
    const next = !featured;
    const res = await fetch(`/api/admin/events/${eventId}/featured`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_featured: next }),
    });
    if (res.ok) setFeatured(next);
    setLoading(false);
  }

  return (
    <button
      onClick={toggle}
      disabled={loading}
      title={featured ? "Remove from featured" : "Mark as featured"}
      className={cn(
        "p-1.5 rounded-lg transition-colors",
        featured
          ? "text-amber-400 hover:text-amber-500 hover:bg-amber-50"
          : "text-zinc-300 hover:text-amber-400 hover:bg-amber-50"
      )}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      ) : (
        <Star className={cn("h-4 w-4", featured && "fill-amber-400")} />
      )}
    </button>
  );
}
