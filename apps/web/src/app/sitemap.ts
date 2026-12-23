import type { MetadataRoute } from "next";

import { LANDING_PAGES } from "@/features/seo/landing-pages";
import { SITE_PAGES } from "@/features/seo/site-pages";
import { absoluteUrl } from "@/lib/site";

/**
 * Public, indexable pages only. `lastModified` is the day a page's content really changed
 * (written by hand in landing-pages.ts); the live pages have none, because their lists change
 * by the minute and a made-up date would teach crawlers to ignore the real ones.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...[...LANDING_PAGES, ...SITE_PAGES].map((page) => ({
      url: absoluteUrl(page.path),
      lastModified: page.updated,
    })),
    ...["/guides", "/race", "/competitions", "/challenges", "/leaderboards"].map((path) => ({
      url: absoluteUrl(path),
    })),
  ];
}
