import { join } from "node:path";

import type { NextConfig } from "next";

/** Server-side only: where the Next.js server forwards `/api/*` requests. */
const apiUrl = process.env.API_URL ?? "http://localhost:4000";

const isDev = process.env.NODE_ENV !== "production";
/** HTTPS-only measures apply when the public site is HTTPS (not to local production builds). */
const isHttps = (process.env.NEXT_PUBLIC_SITE_URL ?? "").startsWith("https://");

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
 * and the realtime server. Dev mode adds eval for React's debugging tools.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self' ${socketSources().join(" ")}`,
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
  // The typing test moved to /typing-test (an indexable landing page).
  redirects: () =>
    Promise.resolve([
      { source: "/test", destination: "/typing-test", permanent: true },
      // The exam simulator was retired: old links land on the academy.
      { source: "/exams", destination: "/academy", permanent: true },
      { source: "/exams/:path*", destination: "/academy", permanent: true },
    ]),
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
