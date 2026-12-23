import type { MetadataRoute } from "next";

import { absoluteUrl } from "@/lib/site";

/**
 * Pages that shouldn't be listed (accounts, rooms, profiles, shared results) aren't blocked
 * here: they answer `noindex` or a redirect to the sign-in page, and a crawler can only see
 * that if it may fetch them. A blocked page that is linked from every header can still be
 * listed, as a bare address.
 *
 * The API is blocked, except the public lists that the leaderboard, race, competition and
 * challenge pages load in the browser: without them Google would render those pages empty.
 * API answers carry `X-Robots-Tag: noindex` (next.config.ts), so they are never listed.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: [
        "/",
        "/api/v1/leaderboards/",
        "/api/v1/races/",
        "/api/v1/contests",
        "/api/v1/challenges/current",
        "/api/v1/platform",
      ],
      disallow: ["/api/", "/admin"],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
