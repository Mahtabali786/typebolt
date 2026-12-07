"use client";

import { describeSetup, type CurrentChallenge } from "@typinglab/shared";
import type { ReactNode } from "react";

import { cx } from "@/lib/cx";

import { challengeStatus, criteriaText, PERIOD_LABEL, timeLeft } from "../lib/format";

const BADGE = {
  passed: { text: "Passed", className: "bg-success/15 text-success" },
  attempted: { text: "Not passed yet", className: "bg-warning/15 text-warning" },
  new: null,
  "signed-out": null,
} as const;

/** One running challenge: what to type, what to reach, the reward and the player's record. */
export function ChallengeCard({
  challenge,
  action,
}: {
  challenge: CurrentChallenge;
  action: ReactNode;
}) {
  const badge = BADGE[challengeStatus(challenge.progress)];
  return (
    <article className="flex flex-col gap-3 rounded-(--radius-card) border border-border bg-surface p-5">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="font-medium tracking-wide text-accent uppercase">
          {PERIOD_LABEL[challenge.period]}
        </span>
        <span className="text-fg-muted tabular-nums">{timeLeft(challenge.endsAt, new Date())}</span>
      </div>
      <div>
        <h3 className="text-lg font-semibold">{challenge.title}</h3>
        <p className="mt-0.5 text-sm text-pretty text-fg-muted">{challenge.description}</p>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-fg-muted">Test</dt>
        <dd>{describeSetup(challenge.setup)}</dd>
        <dt className="text-fg-muted">Goal</dt>
        <dd className="font-medium tabular-nums">{criteriaText(challenge.criteria)}</dd>
        {challenge.xpReward > 0 && (
          <>
            <dt className="text-fg-muted">Reward</dt>
            <dd className="tabular-nums">{challenge.xpReward} XP</dd>
          </>
        )}
      </dl>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-1">
        {badge ? (
          <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-medium", badge.className)}>
            {badge.text}
          </span>
        ) : (
          <span />
        )}
        {action}
      </div>
    </article>
  );
}
