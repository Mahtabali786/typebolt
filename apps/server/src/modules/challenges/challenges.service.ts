import { randomInt } from "node:crypto";

import {
  CHALLENGE_PERIODS,
  challengeCriteriaSchema,
  challengeEndsAt,
  currentPeriodStart,
  dayStart,
  isChallengeActive,
  MAX_SEED,
  normalizeSetup,
  testSetupSchema,
  utcDay,
  type ChallengeProgress,
  type ChallengeSession,
  type CurrentChallenge,
  type CurrentChallenges,
  type TestSetup,
} from "@typinglab/shared";

import { HttpError } from "../../utils/http-error.js";
import { issueAttempt } from "../tests/tests.service.js";
import { challengesRepository, type ChallengeRow } from "./challenges.repository.js";

/**
 * Daily and weekly challenges, player side (docs/ADMIN.md §4.6). Staff schedule them; a
 * player starts one while it runs and plays it as an ordinary issued test. The submission
 * endpoint judges it and pays the XP reward once (tests.service / tests.repository).
 */

/** The stored setup, or null if it no longer parses (then the challenge isn't offered). */
function setupOf(row: ChallengeRow): TestSetup | null {
  const parsed = testSetupSchema.safeParse(row.testConfig);
  return parsed.success ? normalizeSetup(parsed.data) : null;
}

function toCurrent(
  row: ChallengeRow,
  setup: TestSetup,
  progress: ChallengeProgress | null,
): CurrentChallenge {
  const startsOn = utcDay(row.startsOn);
  return {
    id: row.id,
    period: row.period,
    startsOn,
    endsAt: challengeEndsAt(row.period, startsOn).toISOString(),
    title: row.title,
    description: row.description,
    languageCode: row.languageCode,
    setup,
    criteria: challengeCriteriaSchema.parse(row.criteria),
    xpReward: row.xpReward,
    progress,
  };
}

/** Today's daily and this week's weekly challenge, with the player's record if signed in. */
export async function getCurrentChallenges(
  userId: string | undefined,
  now = new Date(),
): Promise<CurrentChallenges> {
  const rows = await challengesRepository.findStartingOn(
    CHALLENGE_PERIODS.map((period) => ({
      period,
      startsOn: dayStart(currentPeriodStart(period, now)),
    })),
  );
  const verdicts = userId
    ? await challengesRepository.findVerdicts(
        userId,
        rows.map((row) => row.id),
      )
    : [];
  const current = (period: (typeof CHALLENGE_PERIODS)[number]) => {
    const row = rows.find((item) => item.period === period);
    const setup = row && setupOf(row);
    if (!row || !setup) return null;
    const mine = verdicts.filter((verdict) => verdict.challengeId === row.id);
    const progress = userId
      ? { attempted: mine.length > 0, passed: mine.some((verdict) => verdict.passed) }
      : null;
    return toCurrent(row, setup, progress);
  };
  return { daily: current("DAILY"), weekly: current("WEEKLY") };
}

/** Issues a running challenge's test. Replays are allowed; the reward is paid once. */
export async function startChallenge(
  userId: string,
  id: string,
  now = new Date(),
): Promise<ChallengeSession> {
  const row = await challengesRepository.findById(id);
  if (!row) throw HttpError.notFound("Challenge");
  if (!isChallengeActive(row.period, utcDay(row.startsOn), now)) {
    throw new HttpError("CONFLICT", "This challenge isn't running");
  }
  const setup = setupOf(row);
  if (!setup) throw new HttpError("SERVICE_UNAVAILABLE", "This challenge is not available");

  const issued = await issueAttempt(
    userId,
    setup,
    randomInt(0, MAX_SEED + 1),
    {
      context: "CHALLENGE",
      challengeId: row.id,
      ...(row.passageId && { passageId: row.passageId }),
    },
    now,
  );
  return {
    ...issued,
    challenge: {
      id: row.id,
      period: row.period,
      title: row.title,
      criteria: challengeCriteriaSchema.parse(row.criteria),
      xpReward: row.xpReward,
    },
  };
}
