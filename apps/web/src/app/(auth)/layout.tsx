import { APP_NAME } from "@typinglab/shared";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { BrandLockup, Logo } from "@/components/logo";
import { TypingQuote } from "@/components/typing-quote";

/** Sign-in and account pages: useful to visitors, not to search results. */
export const metadata: Metadata = { robots: { index: false, follow: true } };

/** Where the logo sits: a touch up and to the right of the middle, along its own diagonal. */
const CENTRE_X = "53%";
const CENTRE = "49%";

/** Film grain (SVG noise), tiled. */
const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-6 py-6 sm:px-10">
        <Logo />
        <main className="flex flex-1 items-center justify-center py-12">{children}</main>
      </div>
      {/* The logo large, rising at 45° from the bottom left to the top right. */}
      <aside
        aria-label={APP_NAME}
        className="relative hidden overflow-hidden border-l border-border bg-surface-muted/50 lg:block"
      >
        {/* A soft glow in the theme's accent, centred on the logo. */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background: `radial-gradient(52% 40% at ${CENTRE_X} ${CENTRE}, color-mix(in srgb, var(--tl-accent) 13%, transparent), transparent 72%)`,
          }}
        />
        {/* Ruled lines along the logo's 45°, like lines of text, fading out to the edges. */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundImage:
              "repeating-linear-gradient(135deg, color-mix(in srgb, var(--tl-fg) 7%, transparent) 0 1px, transparent 1px 30px)",
            maskImage: `radial-gradient(50% 46% at ${CENTRE_X} ${CENTRE}, black, transparent 82%)`,
          }}
        />
        {/* Fine grain, for a printed rather than flat surface. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.06] mix-blend-multiply dark:opacity-[0.08] dark:mix-blend-screen"
          style={{ backgroundImage: GRAIN, backgroundSize: "180px 180px" }}
        />
        {/* Crop marks at the corners, framing the panel like a print layout. */}
        {[
          "top-7 left-7 border-t border-l",
          "top-7 right-7 border-t border-r",
          "bottom-7 left-7 border-b border-l",
          "right-7 bottom-7 border-r border-b",
        ].map((corner) => (
          <span
            key={corner}
            aria-hidden="true"
            className={`absolute size-4 border-fg/25 ${corner}`}
          />
        ))}

        <div
          aria-hidden="true"
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: CENTRE_X, top: CENTRE }}
        >
          <div className="flex -rotate-45 flex-col items-center gap-[clamp(1rem,1.6vw,1.6rem)] select-none">
            <BrandLockup className="text-[clamp(3.5rem,7vw,7.5rem)] leading-none drop-shadow-sm" />
            {/* A quote being typed, centred under the wordmark on the same diagonal. Aligned
                to the lockup's start it ran down-left past the bolt into the caption below. */}
            <TypingQuote className="text-[clamp(0.85rem,1.2vw,1.15rem)] tracking-wide whitespace-nowrap" />
          </div>
        </div>

        <div className="absolute inset-x-0 bottom-10 px-12 text-center">
          <p className="text-lg font-semibold">Type faster. Strike cleaner.</p>
          <p className="mt-1 text-sm text-fg-muted">
            Your account keeps every test, streak and rating in one place.
          </p>
          {/* Three quiet facts in place of decoration. */}
          <p className="mt-5 flex items-center justify-center gap-3 text-xs text-fg-subtle">
            <span>wpm</span>
            <span aria-hidden="true" className="size-1 rounded-full bg-fg-subtle/60" />
            <span>accuracy</span>
            <span aria-hidden="true" className="size-1 rounded-full bg-fg-subtle/60" />
            <span>streaks</span>
          </p>
        </div>
      </aside>
    </div>
  );
}
