import type { NextConfig } from "next";

/** Server-side only: where the Next.js server forwards `/api/*` requests. */
const apiUrl = process.env.API_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Proxying keeps REST calls same-origin, so auth cookies stay first-party and no CORS is needed.
  rewrites: () => Promise.resolve([{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }]),
};

export default nextConfig;
