import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  /** Trust Issues used to have the site to itself. Its address opens the same page with its box in front. Rooms and QR codes there go on working. */
  redirects: async () => [
    { source: "/", has: [{ type: "host", value: "trust-issues.data-roo.com" }], missing: [{ type: "query", key: "code" }], destination: "https://games.data-roo.com/?game=trust-issues", permanent: false },
  ],
  turbopack: {
    rules: {
      "*.css": {
        // The last one goes first.
        loaders: ["./scripts/color-mix.cjs", "./scripts/outlines.cjs", "./scripts/container-units.cjs", "@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
