import type { Rarity, RewardArt, TrophyTier } from "@typinglab/shared";

/**
 * Colours for reward artwork. Each reward is drawn in its trophy metal or, for badges and
 * medals, in its rarity colour, so the colour alone says how rare it is.
 */

export interface Tone {
  /** Highlight, body and shadow of the material. */
  light: string;
  base: string;
  dark: string;
  /** The glow around an unlocked reward. */
  glow: string;
}

export const RARITY_LABEL: Record<Rarity, string> = {
  common: "Common",
  uncommon: "Uncommon",
  rare: "Rare",
  epic: "Epic",
  legendary: "Legendary",
  mythic: "Mythic",
};

export const RARITY_TONE: Record<Rarity, Tone> = {
  common: { light: "#e4e8ec", base: "#a7b0ba", dark: "#5f6873", glow: "#a7b0ba" },
  uncommon: { light: "#b9f2d5", base: "#3fb27f", dark: "#1d6b49", glow: "#3fb27f" },
  rare: { light: "#c4dcff", base: "#3d8bfd", dark: "#1c4fa8", glow: "#3d8bfd" },
  epic: { light: "#e6cdff", base: "#a45cf0", dark: "#5b2499", glow: "#a45cf0" },
  legendary: { light: "#ffe7b0", base: "#f2a33a", dark: "#a35c0c", glow: "#f6b04a" },
  mythic: { light: "#ffd1e6", base: "#ff4f9a", dark: "#8f1a59", glow: "#ff5fa8" },
};

export const TIER_LABEL: Record<TrophyTier, string> = {
  bronze: "Bronze",
  silver: "Silver",
  gold: "Gold",
  platinum: "Platinum",
  diamond: "Diamond",
  legendary: "Legendary",
};

export const TIER_TONE: Record<TrophyTier, Tone> = {
  bronze: { light: "#f3b98a", base: "#c27a3e", dark: "#7a4219", glow: "#d48a4b" },
  silver: { light: "#f7f9fb", base: "#b9c0ca", dark: "#6c7480", glow: "#cfd6df" },
  gold: { light: "#fff1b8", base: "#f0bd3c", dark: "#9a6a0a", glow: "#f5c84a" },
  platinum: { light: "#eafffd", base: "#9adbd8", dark: "#3f8590", glow: "#9fe3e0" },
  diamond: { light: "#eef8ff", base: "#7cc4ff", dark: "#3157c7", glow: "#8fd3ff" },
  legendary: { light: "#ffe2a8", base: "#ff8a3d", dark: "#b0234f", glow: "#ff7a59" },
};

/** The material a reward is made of. */
export function toneOf(art: Pick<RewardArt, "kind" | "rarity" | "tier">): Tone {
  return art.kind === "trophy" && art.tier ? TIER_TONE[art.tier] : RARITY_TONE[art.rarity];
}

/** Rarities that get animated light behind them once unlocked. */
export const RADIANT: ReadonlySet<Rarity> = new Set(["legendary", "mythic"]);

/** A material colour as readable text in any theme: pale metals lean towards the text colour. */
export const inkOf = (tone: Tone) => `color-mix(in srgb, ${tone.base} 72%, var(--tl-fg))`;
