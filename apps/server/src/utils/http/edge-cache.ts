import type { Response } from "express";

/**
 * Lets the CDN in front of the web app keep a public answer for `seconds`, and go on serving
 * it for `staleSeconds` more while it asks for a fresh one, so visitors get it from nearby
 * and never wait for this server to wake up. Browsers always ask the CDN again.
 * Only for answers that are the same for everyone. Call it once the answer is ready, so an
 * error is never cached.
 * The web app opts each such path in (next.config.ts).
 */
export function cacheAtEdge(res: Response, seconds: number, staleSeconds: number): void {
  res.set(
    "Cache-Control",
    `public, max-age=0, s-maxage=${String(seconds)}, stale-while-revalidate=${String(staleSeconds)}`,
  );
}
