import type { ReactNode } from "react";

import { cx } from "@/lib/cx";

const ICONS = {
  // People: how many take part.
  people:
    "M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm0 2c-2.7 0-8 1.3-8 4v2h10v-2c0-1 .4-1.9 1.1-2.6C10.1 13.6 8.9 13 8 13Zm8 0c-2.7 0-8 1.3-8 4v2h16v-2c0-2.7-5.3-4-8-4Z",
  // Crown: the leader or the winner.
  crown: "M3 18h18l1.5-11-5.5 4-5-7-5 7-5.5-4L3 18Zm0 2h18v2H3v-2Z",
  // Clock: time left or until the start.
  clock: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 10.6 3.5 2.1-.8 1.3L11 13.2V7h2v5.6Z",
  // Repeat: tries.
  tries:
    "M17 1l4 4-4 4V6H7a3 3 0 0 0-3 3v2H2V9a5 5 0 0 1 5-5h10V1ZM7 23l-4-4 4-4v3h10a3 3 0 0 0 3-3v-2h2v2a5 5 0 0 1-5 5H7v3Z",
  // Lightning: live now.
  live: "M13 2 4 14h7l-1 8 9-12h-7l1-8Z",
} as const;

export type StatIcon = keyof typeof ICONS;

/**
 * One fact as a small chip: an icon and a short value ("12", "mehtab 65 wpm", "5h 30m"),
 * with the full meaning as its tooltip and for screen readers.
 */
export function StatChip({
  icon,
  label,
  strong = false,
  children,
}: {
  icon: StatIcon;
  /** What the value is, in words ("Typists", "Leader", "Ends in"). */
  label: string;
  /** Highlighted (the leader, a live event). */
  strong?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      title={label}
      className={cx(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap tabular-nums",
        strong ? "bg-accent/15 text-accent" : "bg-fg/5 text-fg-muted",
      )}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5 shrink-0 fill-current">
        <path d={ICONS[icon]} />
      </svg>
      <span className="sr-only">{label}: </span>
      {children}
    </span>
  );
}

/** "2d 5h", "5h 30m" or "12m" until a moment (never negative). */
export function shortDuration(until: string, now: number): string {
  const minutes = Math.max(0, Math.floor((Date.parse(until) - now) / 60_000));
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${String(days)}d ${String(hours % 24)}h`;
  if (hours > 0) return `${String(hours)}h ${String(minutes % 60)}m`;
  return `${String(minutes)}m`;
}
