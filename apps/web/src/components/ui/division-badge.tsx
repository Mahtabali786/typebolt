import { ratingTier, tierProgress, type RatingTier } from "@typinglab/shared";

import { cx } from "@/lib/cx";

/** Each tier's colour and mark: metals, then gems, then the crown. */
const TIER_STYLE: Record<RatingTier, { mark: string; color: string }> = {
  Bronze: { mark: "◆", color: "#c47a3d" },
  Silver: { mark: "◆", color: "#9aa6b2" },
  Gold: { mark: "◆", color: "#d9a514" },
  Platinum: { mark: "⬢", color: "#3fb5a5" },
  Diamond: { mark: "⬢", color: "#5b8cff" },
  Master: { mark: "♛", color: "#b05cff" },
};

/**
 * A rating's division (Bronze → Master) as a small coloured badge. With `progress`, a thin
 * bar shows the way to the next division.
 */
export function DivisionBadge({
  rating,
  progress = false,
  className,
}: {
  rating: number;
  progress?: boolean;
  className?: string;
}) {
  const tier = ratingTier(rating);
  const style = TIER_STYLE[tier];
  const way = tierProgress(rating);
  return (
    <span className={cx("inline-flex flex-col gap-1", className)}>
      <span
        className="inline-flex w-fit items-center gap-1 rounded-full border px-2 py-px text-[11px] font-semibold"
        style={{
          color: style.color,
          borderColor: `color-mix(in srgb, ${style.color} 45%, transparent)`,
          background: `color-mix(in srgb, ${style.color} 12%, transparent)`,
        }}
        title={
          way.next
            ? `${tier}: ${String(Math.max(0, Math.ceil(way.next.min - rating)))} rating to ${way.next.name}`
            : `${tier}: the top division`
        }
      >
        <span aria-hidden="true">{style.mark}</span>
        {tier}
      </span>
      {progress && way.next && (
        <span className="flex items-center gap-1.5 text-[10px] text-fg-muted">
          <span className="h-1 w-16 overflow-hidden rounded-full bg-fg/10">
            <span
              className="block h-full rounded-full"
              style={{ width: `${String(way.share * 100)}%`, background: style.color }}
            />
          </span>
          {Math.max(0, Math.ceil(way.next.min - rating))} to {way.next.name}
        </span>
      )}
    </span>
  );
}
