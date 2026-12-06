import type { NextConfig } from "next";

/** Server-side only: where the Next.js server forwards `/api/*` requests. */
const apiUrl = process.env.API_URL ?? "http://localhost:4000";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Proxying keeps REST calls same-origin, so auth cookies stay first-party and no CORS is needed.
  rewrites: () => Promise.resolve([{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }]),
  headers: () =>
    Promise.resolve([
      { source: "/:path*", headers: securityHeaders },
      // Pages opened from email links carry single-use tokens in the URL: never leak them
      // to third parties through the Referer header.
      ...["/reset-password", "/verify-email"].map((source) => ({
        source,
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      })),
    ]),
};

export default nextConfig;
