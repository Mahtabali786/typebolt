import type { Metadata } from "next";

import { absoluteUrl, SITE_NAME } from "@/lib/site";

import type { LandingPage } from "./landing-pages";

/**
 * The site's social preview image (app/opengraph-image.tsx). Metadata merging is shallow,
 * so a page that sets its own `openGraph` must name the image again.
 */
export const SHARE_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: SITE_NAME };

/** Title, description, canonical URL and Open Graph tags for a landing page. */
export function landingMetadata(page: LandingPage): Metadata {
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: page.path },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      url: absoluteUrl(page.path),
      title: page.title,
      description: page.description,
      images: [SHARE_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: page.title,
      description: page.description,
      images: [SHARE_IMAGE.url],
    },
  };
}

/** BreadcrumbList structured data from the home page down to `page`. */
export function breadcrumbs(trail: readonly { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}
