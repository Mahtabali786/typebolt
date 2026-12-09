import { cx } from "@/lib/cx";

/** Gold, silver and bronze: decorative ranks for the top three (the number is always shown). */
export const MEDAL = {
  1: { ring: "ring-[#d4a72c]", fill: "bg-[#d4a72c]", soft: "from-[#d4a72c]/18", label: "First" },
  2: { ring: "ring-[#a3acb9]", fill: "bg-[#a3acb9]", soft: "from-[#a3acb9]/18", label: "Second" },
  3: { ring: "ring-[#c07a45]", fill: "bg-[#c07a45]", soft: "from-[#c07a45]/18", label: "Third" },
} as const;

export function isMedal(rank: number): rank is 1 | 2 | 3 {
  return rank >= 1 && rank <= 3;
}

/** A rank: a medal disc for the top three, a plain number after. */
export function RankBadge({ rank, className }: { rank: number; className?: string }) {
  if (!isMedal(rank)) {
    return (
      <span
        className={cx("inline-block min-w-7 text-center text-fg-muted tabular-nums", className)}
      >
        {rank}
      </span>
    );
  }
  return (
    <span
      aria-label={`${MEDAL[rank].label} place`}
      className={cx(
        "inline-flex size-7 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm",
        MEDAL[rank].fill,
        className,
      )}
    >
      {rank}
    </span>
  );
}
