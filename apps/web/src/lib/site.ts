import { APP_NAME } from "@typinglab/shared";

/**
 * The public origin the site is served from, used for canonical URLs, the sitemap and
 * Open Graph links. Set NEXT_PUBLIC_SITE_URL in production (docs/DEPLOYMENT.md).
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(
  /\/+$/,
  "",
);

export const SITE_NAME = APP_NAME;

/** An absolute URL for a site path. */
export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
