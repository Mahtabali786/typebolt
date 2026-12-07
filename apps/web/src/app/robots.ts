import type { MetadataRoute } from "next";

import { absoluteUrl } from "@/lib/site";

/**
 * Account, admin and in-game pages have nothing to index (and are behind sign-in). Public
 * profiles and shared results are not blocked here: they carry `noindex`, which crawlers
 * can only see if they are allowed to fetch the page.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/admin",
        "/settings",
        "/analytics",
        "/practice",
        "/race",
        "/friends",
        "/achievements",
        "/exams/results",
      ],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
