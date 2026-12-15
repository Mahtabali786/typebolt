"use client";

import { MAX_FEATURED } from "@typinglab/shared";
import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";

import { RARITY_LABEL, toneOf, inkOf } from "../lib/palette";
import { remaining, share, type RewardItem } from "../lib/rewards";
import { kindLine } from "./reward-card";
import { RewardArt } from "./reward-art";

/** A reward up close: large artwork, what it's for, the way to it, and featuring it. */
export function RewardDialog({
  item,
  featured,
  featuredCount,
  canFeature,
  onFeature,
  onClose,
}: {
  item: RewardItem;
  featured: boolean;
  featuredCount: number;
  canFeature: boolean;
  onFeature: (on: boolean) => void;
  onClose: () => void;
}) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Before the page's own shortcuts see it.
      event.stopPropagation();
      event.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
    };
  }, [onClose]);

  const unlocked = item.unlockedAt !== null;
  const tone = toneOf(item.def);
  const full = featuredCount >= MAX_FEATURED && !featured;
  return (
    <div
      className="rw-reveal"
      role="dialog"
      aria-modal="true"
      aria-label={item.hidden ? "Secret reward" : item.def.name}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="rw-reveal-card flex flex-col items-center gap-3 rounded-3xl border border-border bg-surface p-6 text-center shadow-2xl"
        style={{ ["--rw-glow" as string]: tone.glow }}
      >
        <button
          ref={close}
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 grid size-8 place-items-center rounded-full text-fg-muted hover:bg-surface-muted hover:text-fg"
          aria-label="Close"
        >
          ✕
        </button>
        <RewardArt
          art={item.def}
          group={item.def.group}
          locked={!unlocked}
          hidden={item.hidden}
          size={168}
          className="rw-reveal-art my-2"
        />
        <p className="text-xs font-bold tracking-widest uppercase" style={{ color: inkOf(tone) }}>
          {kindLine(item)}
          {kindLine(item).startsWith(RARITY_LABEL[item.def.rarity])
            ? ""
            : ` · ${RARITY_LABEL[item.def.rarity]}`}
        </p>
        <h2 className="text-2xl font-bold tracking-tight">
          {item.hidden ? "Secret reward" : item.def.name}
        </h2>
        <p className="text-sm text-fg-muted">
          {item.hidden ? "Some rewards stay hidden until you earn them." : item.def.description}
        </p>
        {!unlocked && !item.hidden && (
          <div className="w-full">
            {item.target > 1 && (
              <div
                className="rw-xp"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={item.target}
                aria-valuenow={Math.min(item.progress, item.target)}
              >
                <span style={{ width: `${String(share(item) * 100)}%`, background: tone.base }} />
              </div>
            )}
            <p className="mt-2 text-sm font-medium">{remaining(item)}</p>
          </div>
        )}
        <dl className="mt-1 flex gap-6 text-sm">
          <div>
            <dt className="text-xs text-fg-muted">Reward</dt>
            <dd className="font-semibold tabular-nums">+{item.def.xpReward.toLocaleString()} XP</dd>
          </div>
          {unlocked && (
            <div>
              <dt className="text-xs text-fg-muted">Unlocked</dt>
              <dd className="font-semibold">
                {new Date(item.unlockedAt ?? "").toLocaleDateString()}
              </dd>
            </div>
          )}
        </dl>
        {unlocked && canFeature && (
          <Button
            variant={featured ? "secondary" : "primary"}
            disabled={full}
            onClick={() => {
              onFeature(!featured);
            }}
          >
            {featured
              ? "Remove from profile"
              : full
                ? `Profile showcase full (${String(MAX_FEATURED)})`
                : "Feature on my profile"}
          </Button>
        )}
      </div>
    </div>
  );
}
