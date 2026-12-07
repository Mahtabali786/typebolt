import type { ChallengePeriod } from "../constants/enums.js";

/**
 * Daily and weekly challenge periods, in UTC. A daily challenge runs for the day it starts
 * on; a weekly one for the seven days from its Monday.
 */

const DAY_MS = 86_400_000;

/** Days a challenge of each period stays open. */
export const CHALLENGE_PERIOD_DAYS: Record<ChallengePeriod, number> = { DAILY: 1, WEEKLY: 7 };

/** The UTC calendar day of an instant, "YYYY-MM-DD". */
export function utcDay(instant: Date): string {
  return instant.toISOString().slice(0, 10);
}

/** Midnight UTC at the start of a "YYYY-MM-DD" day. */
export function dayStart(day: string): Date {
  return new Date(`${day}T00:00:00Z`);
}

/** The Monday (UTC) of the week an instant falls in. */
export function weekStart(instant: Date): string {
  const sinceMonday = (instant.getUTCDay() + 6) % 7;
  return utcDay(new Date(dayStart(utcDay(instant)).getTime() - sinceMonday * DAY_MS));
}

/** The start date of the challenge of a period that is running at an instant. */
export function currentPeriodStart(period: ChallengePeriod, now: Date): string {
  return period === "WEEKLY" ? weekStart(now) : utcDay(now);
}

/** The instant a challenge closes (exclusive). */
export function challengeEndsAt(period: ChallengePeriod, startsOn: string): Date {
  return new Date(dayStart(startsOn).getTime() + CHALLENGE_PERIOD_DAYS[period] * DAY_MS);
}

/** startsOn ≤ now < startsOn + 1 day (daily) or + 7 days (weekly). */
export function isChallengeActive(period: ChallengePeriod, startsOn: string, now: Date): boolean {
  const start = dayStart(startsOn).getTime();
  return start <= now.getTime() && now.getTime() < challengeEndsAt(period, startsOn).getTime();
}

export interface ChallengeCriteria {
  minWpm: number;
  minAccuracy: number;
}

/** Whether a score meets a challenge's criteria (integrity is checked separately). */
export function meetsChallengeCriteria(
  criteria: ChallengeCriteria,
  score: { wpm: number; accuracy: number },
): boolean {
  return score.wpm >= criteria.minWpm && score.accuracy >= criteria.minAccuracy;
}
