import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Eventry — Event Management & Ticketing",
    short_name: "Eventry",
    description: "Create, manage, and attend events with ease",
    start_url: "/",
    display: "standalone",
    background_color: "#0f172a",
    theme_color: "#6366f1",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "My Tickets",
        url: "/attendee/tickets",
        description: "View your event tickets",
      },
      {
        name: "Check-In",
        url: "/staff/checkin",
        description: "Scan attendee QR codes",
      },
    ],
  };
}
