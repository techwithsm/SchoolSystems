import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // The sync reads data/countries/*.json and data/stats/*.csv at runtime;
  // make sure they are deployed with the admin page.
  outputFileTracingIncludes: {
    '/admin': ['./data/**/*'],
  },
  partialPrefetching: true,
  // Search moved from "/" to "/search": old shared links like /?country=IN&q=…
  // keep working (the query string is carried over).
  async redirects() {
    return ['q', 'country', 'state', 'place', 'type', 'management', 'sel', 'page'].map((key) => ({
      source: '/',
      has: [{ type: 'query' as const, key }],
      destination: '/search',
      permanent: false,
    }));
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
