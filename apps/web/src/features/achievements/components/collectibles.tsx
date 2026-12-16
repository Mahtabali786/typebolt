"use client";

import {
  achievementDefinition,
  COSMETICS,
  isCosmeticUnlocked,
  type Cosmetic,
  type CosmeticSlot,
  type Showcase,
} from "@typinglab/shared";
import { useState } from "react";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { cx } from "@/lib/cx";

import { RARITY_LABEL, RARITY_TONE, inkOf } from "../lib/palette";
import { Banner, EmblemAvatar, FramedAvatar, TitlePlate } from "./flair";

const SLOTS: readonly { value: CosmeticSlot; label: string }[] = [
  { value: "title", label: "Titles" },
  { value: "frame", label: "Frames" },
  { value: "avatar", label: "Avatars" },
  { value: "banner", label: "Banners" },
];

function requirement(cosmetic: Cosmetic): string {
  if ("level" in cosmetic.unlock) return `Reach level ${String(cosmetic.unlock.level)}`;
  const def = achievementDefinition(cosmetic.unlock.achievement);
  return def ? `Earn “${def.isSecret ? "a secret reward" : def.name}”` : "Earn a special reward";
}

/** A small preview of one collectible. */
function Sample({ cosmetic, name }: { cosmetic: Cosmetic; name: string }) {
  switch (cosmetic.slot) {
    case "title":
      return <TitlePlate id={cosmetic.id} className="text-sm" />;
    case "frame":
      return (
        <FramedAvatar
          name={name}
          url={null}
          showcase={{ frame: cosmetic.id, avatar: null }}
          size={52}
        />
      );
    case "avatar":
      return <EmblemAvatar id={cosmetic.id} size={60} />;
    case "banner":
      return (
        <Banner id={cosmetic.id} preview className="h-16 w-full">
          <span />
        </Banner>
      );
  }
}

/**
 * Titles, frames, emblem avatars and banners: what's unlocked can be worn; what's locked
 * says how to earn it. Choices are a draft until saved.
 */
export function Collectibles({
  level,
  unlocked,
  draft,
  name,
  editable,
  onPick,
}: {
  level: number;
  unlocked: ReadonlySet<string>;
  draft: Showcase;
  name: string;
  editable: boolean;
  onPick: (slot: CosmeticSlot, id: string | null) => void;
}) {
  const [slot, setSlot] = useState<CosmeticSlot>("title");
  const items = COSMETICS.filter((cosmetic) => cosmetic.slot === slot);
  const owned = COSMETICS.filter((cosmetic) =>
    isCosmeticUnlocked(cosmetic, level, unlocked),
  ).length;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          label="Collectible type"
          options={SLOTS}
          value={slot}
          onChange={setSlot}
          size="sm"
        />
        <p className="text-sm text-fg-muted">
          {owned} of {COSMETICS.length} collected
        </p>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((cosmetic) => {
          const open = isCosmeticUnlocked(cosmetic, level, unlocked);
          const worn = draft[slot] === cosmetic.id;
          const tone = RARITY_TONE[cosmetic.rarity];
          return (
            <li key={cosmetic.id}>
              <button
                type="button"
                disabled={!open || !editable}
                aria-pressed={worn}
                onClick={() => {
                  onPick(slot, worn ? null : cosmetic.id);
                }}
                className={cx(
                  "rw-card relative flex h-full w-full flex-col items-center gap-2 rounded-2xl border bg-surface p-3 text-center",
                  worn ? "border-accent ring-2 ring-accent/30" : "border-border",
                  !open && "cursor-not-allowed",
                  open && !editable && "cursor-default",
                )}
                data-unlocked={open || undefined}
                style={{ ["--rw-glow" as string]: tone.glow }}
              >
                <span
                  className={cx(
                    "relative grid min-h-20 w-full place-items-center",
                    // Locked: the real colours, softened, so you can see what you're earning.
                    !open && "opacity-60 saturate-[0.55]",
                  )}
                >
                  <Sample cosmetic={cosmetic} name={name} />
                </span>
                {!open && (
                  <span
                    aria-hidden="true"
                    className="absolute top-2 right-2 grid size-6 place-items-center rounded-full border border-border bg-surface-muted text-fg-muted"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="size-3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="5" y="11" width="14" height="10" rx="2" />
                      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                    </svg>
                  </span>
                )}
                <span className={cx("text-sm font-semibold", !open && "text-fg-muted")}>
                  {cosmetic.name}
                </span>
                <span
                  className="text-[11px] font-bold tracking-wider uppercase"
                  style={{ color: open ? inkOf(tone) : undefined }}
                >
                  <span className={cx(!open && "text-fg-subtle")}>
                    {RARITY_LABEL[cosmetic.rarity]}
                  </span>
                </span>
                <span className="text-[11px] text-fg-subtle">
                  {worn
                    ? "Wearing"
                    : open
                      ? editable
                        ? "Tap to wear"
                        : "Unlocked"
                      : requirement(cosmetic)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
