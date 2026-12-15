import {
  cosmeticById,
  LEVELS_PER_RANK,
  RARITIES,
  type Rarity,
  type Showcase,
} from "@typinglab/shared";
import type { ReactNode } from "react";

import { Avatar } from "@/components/ui/avatar";
import { cx } from "@/lib/cx";

import { RARITY_TONE, inkOf } from "../lib/palette";
import { Glyph } from "./glyph";
import { RewardArt } from "./reward-art";

/** Ranks get rarer as they climb: Beginner is common, Grandmaster mythic. */
export function rankRarity(level: number): Rarity {
  const rank = Math.floor((level - 1) / LEVELS_PER_RANK);
  return RARITIES[Math.min(RARITIES.length - 1, rank)] ?? "common";
}

/** The insignia for a level: a winged shield in the rank's rarity, engraved with the level. */
export function RankInsignia({ level, size = 88 }: { level: number; size?: number }) {
  return (
    <RewardArt
      art={{ kind: "badge", rarity: rankRarity(level), glyph: "chevrons", mark: String(level) }}
      group="ranks"
      size={size}
    />
  );
}

/** An emblem avatar: a symbol on a disc in its rarity colours. */
export function EmblemAvatar({ id, size }: { id: string; size: number }) {
  const cosmetic = cosmeticById("avatar", id);
  if (!cosmetic?.glyph) return null;
  const tone = RARITY_TONE[cosmetic.rarity];
  return (
    <span
      className="inline-grid shrink-0 place-items-center rounded-full"
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 35% 30%, ${tone.light}, ${tone.base} 55%, ${tone.dark})`,
      }}
    >
      <svg viewBox="0 0 24 24" width={size * 0.55} height={size * 0.55} aria-hidden="true">
        <Glyph glyph={cosmetic.glyph} color="#fff" />
      </svg>
    </span>
  );
}

/** A profile picture (photo, emblem or initials) inside the chosen frame. */
export function FramedAvatar({
  name,
  url,
  showcase,
  size = 80,
}: {
  name: string;
  url: string | null;
  showcase: Pick<Showcase, "frame" | "avatar">;
  size?: number;
}) {
  const inner = showcase.avatar ? (
    <EmblemAvatar id={showcase.avatar} size={size} />
  ) : (
    <Avatar name={name} url={url} size="lg" />
  );
  const frame = showcase.frame && showcase.frame !== "plain" ? showcase.frame : null;
  return (
    <span
      className={cx("rw-frame relative inline-grid shrink-0 place-items-center rounded-full")}
      data-frame={frame ?? undefined}
      style={{ width: size + 12, height: size + 12 }}
    >
      <span className="grid size-full place-items-center overflow-hidden rounded-full p-1.5">
        <span
          className="grid place-items-center overflow-hidden rounded-full"
          style={{ width: size, height: size }}
        >
          {inner}
        </span>
      </span>
      {frame === "crown" && (
        <svg
          viewBox="0 0 24 24"
          className="absolute -top-3 left-1/2 w-7 -translate-x-1/2 drop-shadow"
          aria-hidden="true"
        >
          <Glyph glyph="crown" color="#f6c445" />
        </svg>
      )}
    </span>
  );
}

/** The chosen title, as a small rarity-coloured plate. */
export function TitlePlate({ id, className }: { id: string | null; className?: string }) {
  const title = id ? cosmeticById("title", id) : undefined;
  if (!title) return null;
  const tone = RARITY_TONE[title.rarity];
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold tracking-wide",
        className,
      )}
      data-rarity={title.rarity}
      style={{
        color: inkOf(tone),
        borderColor: `color-mix(in srgb, ${tone.base} 45%, transparent)`,
        background: `color-mix(in srgb, ${tone.base} 12%, transparent)`,
      }}
    >
      {title.name}
    </span>
  );
}

/** A banner backdrop behind profile and gallery headers. */
export function Banner({
  id,
  className,
  children,
}: {
  id: string | null;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cx(
        "rw-banner relative overflow-hidden rounded-2xl border border-border",
        className,
      )}
      data-banner={id ?? "dawn"}
    >
      <div className="relative">{children}</div>
    </div>
  );
}
