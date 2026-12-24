import { join } from "node:path";

import type { NextConfig } from "next";

/** Server-side only: where the Next.js server forwards `/api/*` requests. */
const apiUrl = process.env.API_URL ?? "http://localhost:4000";

const isDev = process.env.NODE_ENV !== "production";
/** HTTPS-only measures apply when the public site is HTTPS (not to local production builds). */
const isHttps = (process.env.NEXT_PUBLIC_SITE_URL ?? "").startsWith("https://");

/** Analytics is off unless this is set (src/lib/track.ts). */
const googleAnalytics = Boolean(process.env.NEXT_PUBLIC_GA_ID);

/** The realtime server's origin, over HTTP (polling) and WebSocket. */
function socketSources(): string[] {
  const url = new URL(process.env.NEXT_PUBLIC_SOCKET_URL ?? "http://localhost:4000");
  const ws = `${url.protocol === "https:" ? "wss:" : "ws:"}//${url.host}`;
  return [url.origin, ws];
}

/**
 * Content-Security-Policy. Scripts and styles are limited to this origin; inline scripts are
 * still allowed because statically generated pages can't carry a per-request nonce (the
 * theme script, Next.js bootstrap data and JSON-LD are inline). React escapes all
 * user-generated text, and no page renders user HTML. Connections go only to this origin
 * and the realtime server, plus Google Analytics when NEXT_PUBLIC_GA_ID turns it on. Dev mode
 * adds eval for React's debugging tools.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}${googleAnalytics ? " https://www.googletagmanager.com" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self' ${socketSources().join(" ")}${googleAnalytics ? " https://*.google-analytics.com https://*.googletagmanager.com" : ""}`,
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isHttps ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  // Browsers then refuse plain HTTP for this site for a year.
  ...(isHttps
    ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
    : []),
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The Docker image runs Next's self-contained server (apps/web/Dockerfile); traced from
  // the repository root so the shared workspace package is included.
  ...(process.env.NEXT_OUTPUT === "standalone" && {
    output: "standalone" as const,
    outputFileTracingRoot: join(import.meta.dirname, "../.."),
  }),
  poweredByHeader: false,
  // Proxying keeps REST calls same-origin, so auth cookies stay first-party and no CORS is needed.
  // Old addresses go straight to the closest page there is now (no redirect to a redirect).
  redirects: () =>
    Promise.resolve([
      // The typing test is the home page.
      { source: "/test", destination: "/", permanent: true },
      { source: "/typing-test", destination: "/", permanent: true },
      // Retired: the exam simulator, the academy with its lessons, and tournaments.
      { source: "/exams/:path*", destination: "/typing-test/job", permanent: true },
      { source: "/academy/:path*", destination: "/typing-practice", permanent: true },
      { source: "/typing-lessons", destination: "/typing-practice", permanent: true },
      { source: "/tournaments/:path*", destination: "/competitions", permanent: true },
    ]),
  rewrites: () => Promise.resolve([{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }]),
  headers: () =>
    Promise.resolve([
      { source: "/:path*", headers: securityHeaders },
      // Public answers Vercel's CDN may keep for as long as the API says (its edge-cache.ts):
      // by default it doesn't cache what a rewrite brings from another host.
      ...["/api/v1/platform", "/api/v1/races/played"].map((source) => ({
        source,
        headers: [{ key: "x-vercel-enable-rewrite-caching", value: "1" }],
      })),
      // API answers are data, not pages: never listed in search (app/robots.ts).
      { source: "/api/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
      // Pages opened from email links carry single-use tokens in the URL: never leak them
      // to third parties through the Referer header.
      ...["/reset-password", "/verify-email"].map((source) => ({
        source,
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      })),
    ]),
};

export default nextConfig;
