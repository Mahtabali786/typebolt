import Link from "next/link";

import { APP_NAME } from "@typinglab/shared";

/**
 * The bolt takes the theme's accent, so the logo matches whichever theme is chosen (the site
 * theme, a custom accent, or the typing test's theme on its page).
 */
const BOLT = "var(--tl-accent)";

/**
 * The TypeBolt mark: a slanted "T" whose bar splits into an ink half and an accent half, the
 * accent half striking down as a lightning bolt.
 */
export function BoltMark({ size = 22, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <path d="M14 10H33L29 20H10Z" className="fill-fg" />
      <path d="M36 10H56L52 20H45L40 31H49L25 58L31 38H22L32 20Z" fill={BOLT} />
    </svg>
  );
}

/** The bolt and the wordmark at display size, not a link (e.g. the sign-in page's panel). */
export function BrandLockup({ className }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-[0.18em] font-extrabold tracking-tight italic ${className ?? ""}`}
    >
      <BoltMark size={0} className="size-[1.15em]" />
      <span>
        <span className="text-fg">Type</span>
        <span style={{ color: BOLT }}>Bolt</span>
      </span>
    </span>
  );
}

/** The bolt and the wordmark ("Type" in ink, "Bolt" in the theme's accent), linking home. */
export function Logo() {
  return (
    <Link
      href="/"
      aria-label={`${APP_NAME} home`}
      className="inline-flex items-center gap-1.5 text-[1.05rem] font-extrabold tracking-tight italic"
    >
      <BoltMark />
      <span aria-hidden="true">
        <span className="text-fg">Type</span>
        <span style={{ color: BOLT }}>Bolt</span>
      </span>
    </Link>
  );
}
