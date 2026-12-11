import type { RacePlayer } from "@typinglab/shared";

import { cx } from "@/lib/cx";

/**
 * "Bot" or "Ghost" beside a virtual racer's name, with its label (speed, whose run) on
 * hover. Bots and ghosts are never stored with the race.
 */
export function VirtualBadge({ virtual }: { virtual: NonNullable<RacePlayer["virtual"]> }) {
  return (
    <span
      title={virtual.label}
      className={cx(
        "rounded px-1 py-px text-[9px] font-semibold tracking-wide uppercase",
        virtual.kind === "ghost"
          ? "border border-dashed border-accent/60 text-accent"
          : "border border-border text-fg-muted",
      )}
    >
      {virtual.kind === "ghost" ? "Ghost" : "Bot"}
    </span>
  );
}
