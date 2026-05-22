export const dynamic = "force-dynamic";

import { MetadataRoute } from "next";
import { createAdminClient } from "@/lib/supabase/admin";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://eventry.app";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = createAdminClient();

  const { data: events } = await supabase
    .from("events")
    .select("slug, updated_at")
    .eq("status", "published")
    .is("deleted_at", null)
    .order("starts_at", { ascending: false })
    .limit(1000);

  const eventUrls: MetadataRoute.Sitemap = (events ?? []).map((e) => ({
    url: `${APP_URL}/events/${e.slug}`,
    lastModified: e.updated_at ? new Date(e.updated_at) : new Date(),
    changeFrequency: "daily",
    priority: 0.8,
  }));

  return [
    { url: APP_URL, lastModified: new Date(), changeFrequency: "daily", priority: 1 },
    { url: `${APP_URL}/events`, lastModified: new Date(), changeFrequency: "hourly", priority: 0.9 },
    ...eventUrls,
  ];
}
