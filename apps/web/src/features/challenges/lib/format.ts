import type { ChallengePeriod, ChallengeProgress, ChallengeTargets } from "@typinglab/shared";

/** "40 wpm · 95% accuracy"; a zero speed target is left out. */
export function criteriaText(criteria: ChallengeTargets): string {
  return [
    ...(criteria.minWpm > 0 ? [`${String(criteria.minWpm)} wpm`] : []),
    `${String(criteria.minAccuracy)}% accuracy`,
  ].join(" · ");
}

export const PERIOD_LABEL: Record<ChallengePeriod, string> = {
  DAILY: "Daily challenge",
  WEEKLY: "Weekly challenge",
};

/** Time until a challenge closes: "2 days left", "5 h left", "12 min left", "Closed". */
export function timeLeft(endsAt: string, now: Date): string {
  const ms = new Date(endsAt).getTime() - now.getTime();
  if (ms <= 0) return "Closed";
  const minutes = Math.ceil(ms / 60_000);
  if (minutes < 60) return `${String(minutes)} min left`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${String(hours)} h left`;
  return `${String(Math.floor(hours / 24))} days left`;
}

export type ChallengeStatus = "signed-out" | "new" | "attempted" | "passed";

export function challengeStatus(progress: ChallengeProgress | null): ChallengeStatus {
  if (!progress) return "signed-out";
  if (progress.passed) return "passed";
  return progress.attempted ? "attempted" : "new";
}
