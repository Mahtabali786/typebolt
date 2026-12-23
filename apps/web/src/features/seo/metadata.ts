import type { Metadata } from "next";

import { absoluteUrl, SITE_NAME } from "@/lib/site";

import type { LandingPage } from "./landing-pages";

/**
 * The site's social preview image (app/opengraph-image.tsx). Metadata merging is shallow,
 * so a page that sets its own `openGraph` must name the image again.
 */
export const SHARE_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: SITE_NAME };

/** A guide's own sharing image (app/guides/[slug]/opengraph-image.tsx); the site's for the rest. */
const shareImageOf = (page: Partial<PageInfo>) =>
  page.published && page.path
    ? { ...SHARE_IMAGE, url: `${page.path}/opengraph-image`, alt: page.title ?? SITE_NAME }
    : SHARE_IMAGE;

type PageInfo = Pick<LandingPage, "path" | "title" | "description" | "published" | "updated">;

/**
 * Title, description, canonical URL and social tags for an indexable page. Every public page
 * goes through here, so none can ship without a canonical URL or a sharing image.
 */
export function pageMetadata(
  page: Omit<PageInfo, "updated" | "published"> & Partial<PageInfo>,
): Metadata {
  const shared = {
    siteName: SITE_NAME,
    locale: "en",
    url: absoluteUrl(page.path),
    title: page.title,
    description: page.description,
    images: [shareImageOf(page)],
  };
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: page.path },
    openGraph: page.published
      ? {
          ...shared,
          type: "article",
          publishedTime: page.published,
          modifiedTime: page.updated ?? page.published,
        }
      : { ...shared, type: "website" },
    twitter: {
      card: "summary_large_image",
      title: page.title,
      description: page.description,
      images: [shareImageOf(page).url],
    },
  };
}

/** "19 December 2026", for a page's date. */
export const longDate = (day: string): string =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

/** The site's publisher, named once on the home page and referred to by `@id` elsewhere. */
export const ORGANIZATION_ID = absoluteUrl("/#organization");

/** Organization and WebSite structured data, for the home page. */
export const siteGraph = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": ORGANIZATION_ID,
      name: SITE_NAME,
      url: absoluteUrl("/"),
      logo: absoluteUrl("/icon.svg"),
    },
    {
      "@type": "WebSite",
      "@id": absoluteUrl("/#website"),
      name: SITE_NAME,
      url: absoluteUrl("/"),
      inLanguage: "en",
      publisher: { "@id": ORGANIZATION_ID },
    },
  ],
};

/** Article structured data for a guide. The author is the site: no person is claimed. */
export function article(page: LandingPage) {
  const publisher = {
    "@type": "Organization",
    "@id": ORGANIZATION_ID,
    name: SITE_NAME,
    url: absoluteUrl("/"),
  };
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: page.title,
    description: page.description,
    image: absoluteUrl(shareImageOf(page).url),
    datePublished: page.published,
    dateModified: page.updated,
    inLanguage: "en",
    mainEntityOfPage: absoluteUrl(page.path),
    author: publisher,
    publisher,
  };
}

/** A free browser tool (the typing test, the WPM calculator) as structured data. */
export function webApplication(page: LandingPage, name: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name,
    url: absoluteUrl(page.path),
    description: page.description,
    applicationCategory: "EducationalApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires JavaScript",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@id": ORGANIZATION_ID },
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
