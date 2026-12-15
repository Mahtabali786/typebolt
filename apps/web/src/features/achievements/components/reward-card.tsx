"use client";

import { cx } from "@/lib/cx";

import { RARITY_LABEL, TIER_LABEL, toneOf, inkOf } from "../lib/palette";
import { remaining, share, type RewardItem } from "../lib/rewards";
import { RewardArt } from "./reward-art";

export const KIND_LABEL = {
  badge: "Badge",
  trophy: "Trophy",
  medal: "Medal",
  crown: "Ultimate",
} as const;

/** "Gold trophy", "Epic badge", "Mythic ultimate". */
export function kindLine(item: RewardItem): string {
  const { def } = item;
  if (def.kind === "trophy" && def.tier) return `${TIER_LABEL[def.tier]} trophy`;
  return `${RARITY_LABEL[def.rarity]} ${KIND_LABEL[def.kind].toLowerCase()}`;
}

/** A reward in the gallery grid: artwork, name, rarity and the way to it. */
export function RewardCard({
  item,
  isNew,
  featured,
  onOpen,
}: {
  item: RewardItem;
  isNew: boolean;
  featured: boolean;
  onOpen: () => void;
}) {
  const unlocked = item.unlockedAt !== null;
  const tone = toneOf(item.def);
  const progress = share(item);
  return (
    <button
      type="button"
      onClick={onOpen}
      data-unlocked={unlocked || undefined}
      className={cx(
        "rw-card group relative flex h-full w-full flex-col items-center gap-2 rounded-2xl border border-border bg-surface px-3 pt-4 pb-3 text-center",
        isNew && "rw-new",
      )}
      style={{ ["--rw-glow" as string]: tone.glow }}
      aria-label={`${item.hidden ? "Secret reward" : item.def.name}, ${kindLine(item)}, ${unlocked ? "unlocked" : "locked"}`}
    >
      {isNew && (
        <span className="absolute top-2 left-2 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-accent-fg uppercase">
          New
        </span>
      )}
      {featured && (
        <span className="absolute top-2 right-2 text-warning" title="Featured on your profile">
          ★
        </span>
      )}
      <RewardArt
        art={item.def}
        group={item.def.group}
        locked={!unlocked}
        hidden={item.hidden}
        size={84}
      />
      <span className={cx("text-sm leading-tight font-semibold", !unlocked && "text-fg-muted")}>
        {item.hidden ? "???" : item.def.name}
      </span>
      <span
        className="text-[11px] font-bold tracking-wider uppercase"
        style={{ color: unlocked ? inkOf(tone) : undefined }}
      >
        <span className={cx(!unlocked && "text-fg-subtle")}>{kindLine(item)}</span>
      </span>
      <span className="mt-auto w-full">
        {unlocked ? (
          <span className="text-xs text-fg-muted">
            {new Date(item.unlockedAt ?? "").toLocaleDateString(undefined, {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </span>
        ) : (
          <span className="flex flex-col gap-1">
            {progress > 0 && (
              <span className="block h-1.5 overflow-hidden rounded-full bg-surface-muted">
                <span
                  className="block h-full rounded-full"
                  style={{ width: `${String(progress * 100)}%`, background: tone.base }}
                />
              </span>
            )}
            <span className="line-clamp-2 text-[11px] leading-snug text-fg-subtle">
              {remaining(item)}
            </span>
          </span>
        )}
      </span>
    </button>
  );
}
