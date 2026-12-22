import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets a phone on the same Wi-Fi use the dev server through the laptop's IP address.
  // Development only: production ignores this setting.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*"],
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Room for a Christmas gift's photos: up to five of 250 KB each.
    serverActions: { bodySizeLimit: "2mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
