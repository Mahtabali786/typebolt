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
import { BannerArt, FrameRing, Medallion, ringWidth } from "./cosmetic-art";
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

/** An emblem avatar: its symbol on a medallion minted in its rarity's metal and colours. */
export function EmblemAvatar({ id, size }: { id: string; size: number }) {
  const cosmetic = cosmeticById("avatar", id);
  if (!cosmetic?.glyph) return null;
  return <Medallion glyph={cosmetic.glyph} rarity={cosmetic.rarity} size={size} />;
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
    // The photo or initials fill the circle exactly, initials scaled to it.
    <span
      className="grid size-full place-items-center [&>*]:size-full! [&>*]:text-[length:0.38em]!"
      style={{ fontSize: size }}
    >
      <Avatar name={name} url={url} size="lg" />
    </span>
  );
  const frame = showcase.frame ?? "plain";
  const ring = ringWidth(size);
  return (
    <span
      className="rw-frame relative inline-grid shrink-0 place-items-center rounded-full"
      style={{ width: size + ring * 2, height: size + ring * 2 }}
    >
      <span
        className="grid place-items-center overflow-hidden rounded-full"
        style={{ width: size, height: size }}
      >
        {inner}
      </span>
      <FrameRing frame={frame} size={size} />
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

/**
 * A banner: its scene behind profile and gallery headers. With content on top, a scrim in
 * the surface colour fades in from the start side so the name and text stay readable;
 * `preview` shows the scene alone (the collectibles grid).
 */
export function Banner({
  id,
  className,
  preview = false,
  children,
}: {
  id: string | null;
  className?: string;
  preview?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cx(
        "rw-banner relative overflow-hidden rounded-2xl border border-border",
        className,
      )}
    >
      <BannerArt id={id} />
      {!preview && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-linear-to-r from-surface/90 via-surface/70 to-surface/15"
        />
      )}
      <div className="relative">{children}</div>
    </div>
  );
}
