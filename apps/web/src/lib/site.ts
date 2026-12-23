import { APP_NAME } from "@typinglab/shared";

/**
 * The public origin the site is served from, used for canonical URLs, the sitemap and
 * Open Graph links. Set NEXT_PUBLIC_SITE_URL in production (docs/DEPLOYMENT.md).
 */
const VERCEL_DOMAIN = process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL;
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  // On Vercel, the project's production domain: better than canonical URLs on localhost.
  (VERCEL_DOMAIN ? `https://${VERCEL_DOMAIN}` : "http://localhost:3000")
).replace(/\/+$/, "");

export const SITE_NAME = APP_NAME;

/** Where visitors can write to (NEXT_PUBLIC_CONTACT_EMAIL); empty until it is set. */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "";

/**
 * The site's social accounts, shown as logos in the footer. Put an account's address in
 * `href` once it exists: until then its logo is shown without a link, never with a guess.
 */
export const SOCIAL_LINKS: readonly {
  network: "discord" | "x" | "youtube" | "github";
  href: string;
}[] = [
  { network: "discord", href: "" },
  { network: "x", href: "" },
  { network: "youtube", href: "" },
  { network: "github", href: "" },
];

/** An absolute URL for a site path. */
export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
