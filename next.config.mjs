import { createRequire } from "module";
const require = createRequire(import.meta.url);

/** @type {import('next').NextConfig} */
const nextConfig = {
  turbopack: {
    root: new URL(".", import.meta.url).pathname,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
  serverExternalPackages: ["web-push"],
};

// In dev, skip the PWA webpack wrapper — it triggers a Turbopack warning and is a no-op anyway
let finalConfig = nextConfig;

if (process.env.NODE_ENV !== "development") {
  const withPWA = require("@ducanh2912/next-pwa").default({
    dest: "public",
    cacheOnFrontEndNav: true,
    aggressiveFrontEndNavCaching: true,
    reloadOnOnline: true,
    workboxOptions: {
      disableDevLogs: true,
      runtimeCaching: [
        {
          urlPattern: /^https:\/\/.*\.supabase\.co\/rest\/v1\/events.*/i,
          handler: "StaleWhileRevalidate",
          options: {
            cacheName: "events-cache",
            expiration: { maxAgeSeconds: 3600 },
          },
        },
        {
          urlPattern: /\/api\/checkin\/.*/i,
          handler: "NetworkFirst",
          options: {
            cacheName: "checkin-api",
            networkTimeoutSeconds: 5,
          },
        },
      ],
    },
  });
  finalConfig = withPWA(nextConfig);
}

export default finalConfig;
