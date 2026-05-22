import { ImageResponse } from "@vercel/og";
import { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const eventId = searchParams.get("id");

  if (!eventId) {
    return new Response("Missing id", { status: 400 });
  }

  const supabase = createAdminClient();
  const { data: event } = await supabase
    .from("events")
    .select("title, starts_at, venue_city, is_virtual, cover_image_url, organizations(name)")
    .eq("id", eventId)
    .single();

  const title = event?.title ?? "Event";
  const org = (event?.organizations as any)?.name ?? "";
  const date = event?.starts_at
    ? new Date(event.starts_at).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : "";
  const location = event?.is_virtual ? "Virtual Event" : (event?.venue_city ?? "");

  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          width: "100%",
          height: "100%",
          background: "linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4338ca 100%)",
          padding: "60px",
          fontFamily: "sans-serif",
        }}
      >
        {org && (
          <div
            style={{
              color: "#a5b4fc",
              fontSize: "22px",
              marginBottom: "16px",
              letterSpacing: "0.05em",
              textTransform: "uppercase",
            }}
          >
            {org}
          </div>
        )}
        <div
          style={{
            color: "white",
            fontSize: title.length > 40 ? "52px" : "64px",
            fontWeight: "bold",
            lineHeight: 1.1,
            marginBottom: "32px",
            maxWidth: "900px",
          }}
        >
          {title}
        </div>
        <div style={{ display: "flex", gap: "32px", alignItems: "center" }}>
          {date && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#c7d2fe", fontSize: "24px" }}>
              <span>{date}</span>
            </div>
          )}
          {location && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#c7d2fe", fontSize: "24px" }}>
              <span>·</span>
              <span>{location}</span>
            </div>
          )}
        </div>
        <div
          style={{
            position: "absolute",
            top: "60px",
            right: "60px",
            color: "#818cf8",
            fontSize: "20px",
            letterSpacing: "0.05em",
          }}
        >
          Eventry
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
