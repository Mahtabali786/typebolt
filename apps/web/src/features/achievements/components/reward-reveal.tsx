"use client";

import {
  achievementDefinition,
  levelInfo,
  RARITIES,
  type AchievementDefinition,
  type XpGain,
} from "@typinglab/shared";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button, ButtonLink } from "@/components/ui/button";

import { useRefreshProgression } from "../api";
import { RARITY_LABEL, RARITY_TONE, toneOf, inkOf } from "../lib/palette";
import { RankInsignia, rankRarity } from "./flair";
import { kindLine } from "./reward-card";
import { RewardArt } from "./reward-art";

interface Earned {
  code: string;
  name: string;
}

const rarityRank = (def: AchievementDefinition) => RARITIES.indexOf(def.rarity);

/** A repeatable 0–1 scatter (render must stay pure, so no Math.random). */
const noise = (seed: number) => {
  const value = Math.sin(seed * 12.9898) * 43_758.5453;
  return value - Math.floor(value);
};

/** Confetti flying out from the centre: positions are fixed per mount (no layout work). */
function Burst({ colors, count = 36 }: { colors: readonly string[]; count?: number }) {
  const particles = useMemo(() => {
    let n = 1;
    return Array.from({ length: count }, (_, index) => {
      const angle = (index / count) * Math.PI * 2 + noise(n++) * 0.4;
      const distance = 110 + noise(n++) * 120;
      return {
        x: Math.cos(angle) * distance,
        y: Math.sin(angle) * distance - 30,
        size: 5 + noise(n++) * 7,
        round: noise(n++) > 0.5,
        color: colors[index % colors.length] ?? "#fff",
        delay: 0.15 + noise(n++) * 0.25,
        time: 0.9 + noise(n++) * 0.7,
        spin: Math.round(noise(n++) * 540 - 270),
      };
    });
  }, [colors, count]);
  return (
    <>
      {particles.map((particle, index) => (
        <span
          key={index}
          aria-hidden="true"
          className="rw-particle"
          style={{
            ["--x" as string]: `${String(particle.x)}px`,
            ["--y" as string]: `${String(particle.y)}px`,
            ["--s" as string]: `${String(particle.size)}px`,
            ["--r" as string]: particle.round ? "999px" : "2px",
            ["--c" as string]: particle.color,
            ["--d" as string]: `${String(particle.delay)}s`,
            ["--t" as string]: `${String(particle.time)}s`,
            ["--spin" as string]: `${String(particle.spin)}deg`,
          }}
        />
      ))}
    </>
  );
}

/**
 * What a result earned: XP, a level-up and new rewards. A row of reward chips sits on the
 * result; a level-up or a rare-or-better reward also opens a short celebration once.
 */
export function EarnedRewards({
  achievements,
  progression,
  hideLevel = false,
}: {
  achievements: readonly Earned[];
  progression: XpGain | null;
  /** The XP and level are shown elsewhere (the result's level panel): achievements only. */
  hideLevel?: boolean;
}) {
  const refresh = useRefreshProgression();
  const before = progression ? levelInfo(progression.total - progression.gained) : null;
  const after = progression ? levelInfo(progression.total) : null;
  const levelUp = before && after && after.level > before.level ? after : null;
  const rewards = achievements.flatMap((earned) => {
    const def = achievementDefinition(earned.code);
    return def ? [{ ...def, name: earned.name }] : [];
  });
  const star = [...rewards].sort((a, b) => rarityRank(b) - rarityRank(a))[0] ?? null;
  const worthy =
    Boolean(levelUp) || (star !== null && rarityRank(star) >= RARITIES.indexOf("rare"));
  // Callers key this by result, so each result celebrates once.
  const [show, setShow] = useState(worthy);
  const earnedSomething = progression !== null || achievements.length > 0;
  useEffect(() => {
    if (earnedSomething) refresh();
  }, [earnedSomething, refresh]);

  if (!progression && achievements.length === 0) return null;
  if (hideLevel && rewards.length === 0 && !(show && worthy)) return null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {progression && !hideLevel && (
          <span className="rw-chip inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 font-semibold text-accent">
            +{progression.gained} XP
          </span>
        )}
        {after && !hideLevel && (
          <Link
            href="/achievements"
            className="rw-chip inline-flex min-w-40 items-center gap-2 text-xs text-fg-muted hover:text-fg"
            style={{ ["--rw-delay" as string]: "0.08s" }}
          >
            <span className="font-semibold text-fg">{after.label}</span>
            <span className="rw-xp h-1.5! flex-1">
              <span style={{ width: `${String(Math.max(3, after.progress * 100))}%` }} />
            </span>
          </Link>
        )}
        {rewards.map((def, index) => (
          <Link
            key={def.code}
            href="/achievements"
            className="rw-chip inline-flex items-center gap-1.5 rounded-full border py-0.5 ps-0.5 pe-3 font-medium hover:underline"
            style={{
              ["--rw-delay" as string]: `${String(0.16 + index * 0.08)}s`,
              borderColor: `color-mix(in srgb, ${toneOf(def).base} 45%, transparent)`,
              background: `color-mix(in srgb, ${toneOf(def).base} 10%, transparent)`,
            }}
          >
            <RewardArt art={def} group={def.group} size={26} />
            {def.name}
          </Link>
        ))}
      </div>
      {show && (
        <Celebration
          star={star}
          others={rewards.filter((def) => def.code !== star?.code)}
          levelUp={levelUp}
          onClose={() => {
            setShow(false);
          }}
        />
      )}
    </div>
  );
}

function Celebration({
  star,
  others,
  levelUp,
  onClose,
}: {
  star: AchievementDefinition | null;
  others: readonly AchievementDefinition[];
  levelUp: ReturnType<typeof levelInfo> | null;
  onClose: () => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    button.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Before the typing test's own shortcuts see it.
      event.stopPropagation();
      event.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
    };
  }, [onClose]);
  // A level-up into a new rank leads; otherwise the rarest reward does.
  const rankUp = levelUp && (levelUp.level - 1) % 5 === 0;
  const leadReward = star && !rankUp ? star : null;
  const tone = leadReward ? toneOf(leadReward) : RARITY_TONE[rankRarity(levelUp?.level ?? 1)];
  const colors = [tone.light, tone.base, tone.glow, "#ffffff", "#f6c445"];
  return (
    <div
      className="rw-reveal"
      role="dialog"
      aria-modal="true"
      aria-label={
        leadReward ? `Unlocked: ${leadReward.name}` : `Level ${String(levelUp?.level ?? "")}`
      }
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="rw-reveal-card flex flex-col items-center gap-3 rounded-3xl border border-border bg-surface p-7 text-center shadow-2xl"
        style={{ ["--rw-glow" as string]: tone.glow }}
      >
        <div className="relative grid place-items-center py-2">
          <span className="rw-ring" aria-hidden="true" />
          <Burst colors={colors} />
          <span className="rw-reveal-art">
            {leadReward ? (
              <RewardArt art={leadReward} group={leadReward.group} size={168} />
            ) : (
              <RankInsignia level={levelUp?.level ?? 1} size={168} />
            )}
          </span>
        </div>
        <p className="text-xs font-bold tracking-widest uppercase" style={{ color: inkOf(tone) }}>
          {leadReward
            ? `${kindLine({ def: leadReward, progress: 1, target: 1, unlockedAt: "", hidden: false })} unlocked`
            : rankUp
              ? "New rank"
              : "Level up"}
        </p>
        <h2 className="text-3xl font-bold tracking-tight">
          {leadReward ? leadReward.name : levelUp?.label}
        </h2>
        <p className="max-w-xs text-sm text-fg-muted">
          {leadReward
            ? `${leadReward.description} +${String(leadReward.xpReward)} XP · ${RARITY_LABEL[leadReward.rarity]}`
            : `You reached level ${String(levelUp?.level ?? "")}.`}
        </p>
        {(others.length > 0 || (leadReward && levelUp)) && (
          <div className="flex flex-wrap justify-center gap-2 text-xs">
            {leadReward && levelUp && (
              <span className="rounded-full bg-accent-soft px-2.5 py-1 font-semibold text-accent">
                Level up: {levelUp.label}
              </span>
            )}
            {(rankUp && star ? [star, ...others] : others).map((def) => (
              <span
                key={def.code}
                className="inline-flex items-center gap-1 rounded-full border border-border py-0.5 ps-0.5 pe-2.5"
              >
                <RewardArt art={def} group={def.group} size={22} />
                {def.name}
              </span>
            ))}
          </div>
        )}
        <div className="mt-2 flex gap-2">
          <Button ref={button} onClick={onClose}>
            Keep going
          </Button>
          <ButtonLink href="/achievements" variant="secondary">
            View gallery
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
