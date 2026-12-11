import { z } from "zod";

import { LANGUAGE_CODES } from "../constants/typing.js";
import { testSetupSchema } from "../text/setup.js";
import { isoDateTime } from "./api.js";
import { paginationQueryShape, sortQuery } from "./query.js";

/**
 * Typing competitions: an open one-minute test that runs for a day (a private one may run
 * for three or seven days). Everyone types the same text as often as they like; only each
 * player's best verified result counts, and the leader when it ends wins.
 */

export const CONTEST_VISIBILITIES = ["PUBLIC", "PRIVATE"] as const;
export type ContestVisibility = (typeof CONTEST_VISIBILITIES)[number];

/** How long a competition runs, in hours. Public ones always run for a day. */
export const CONTEST_DURATIONS_HOURS = [24, 72, 168] as const;
export type ContestDurationHours = (typeof CONTEST_DURATIONS_HOURS)[number];
export const PUBLIC_CONTEST_HOURS = 24;

/** Every competition is a one-minute test over the language's most common words. */
export const CONTEST_TEST_SECONDS = 60;

/** Competitions a player may create per day (abuse control). */
export const CONTEST_CREATE_LIMIT_PER_DAY = 10;
export const CONTEST_NAME_MAX = 60;

/** Lower-case letters and digits, as in the link: /competitions/k3v9x2qa. */
export const CONTEST_CODE_LENGTH = 8;
export const contestCodeSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(new RegExp(`^[a-z0-9]{${String(CONTEST_CODE_LENGTH)}}$`), "Not a competition code");
export const contestParamsSchema = z.object({ code: contestCodeSchema });

/**
 * The daily race: one public competition per language per UTC day, made by the site the
 * first time anyone opens it. Its code is fixed, so there's never a second one: "d", the
 * language and the day number (since 1970) in base 36, e.g. "den00g1s".
 */
export function dailyContestCode(language: string, at: Date): string {
  const day = Math.floor(at.getTime() / 86_400_000);
  return `d${language}${day.toString(36).padStart(5, "0")}`.slice(0, CONTEST_CODE_LENGTH);
}

/**
 * The weekly cup: the same idea over a week, Monday 00:00 to Monday 00:00 UTC. Code: "w",
 * the language and the week number (Mondays since 1970) in base 36.
 */
export function weeklyContestCode(language: string, at: Date): string {
  // 1 January 1970 was a Thursday: shift so weeks start on Mondays.
  const week = Math.floor((at.getTime() / 86_400_000 + 3) / 7);
  return `w${language}${week.toString(36).padStart(5, "0")}`.slice(0, CONTEST_CODE_LENGTH);
}

/** The Monday 00:00 UTC that starts the week of `at`. */
export function cupWeekStart(at: Date): Date {
  const day = Math.floor(at.getTime() / 86_400_000);
  return new Date((day - ((day + 3) % 7)) * 86_400_000);
}

/** `GET /contests/daily` and `/contests/weekly`: the current one in a language. */
export const dailyContestQuerySchema = z.object({
  language: z.enum(LANGUAGE_CODES).default("en"),
});

const playerSchema = z.object({
  username: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().nullable(),
});
export type ContestPlayer = z.infer<typeof playerSchema>;

// --- List ----------------------------------------------------------------------------------

export const CONTEST_SORT_FIELDS = ["endsAt", "startsAt", "participants", "finished"] as const;

/** `GET /contests`: running public competitions. */
export const contestsQuerySchema = z.object({
  ...paginationQueryShape,
  language: z.enum(LANGUAGE_CODES).optional(),
  sort: sortQuery(CONTEST_SORT_FIELDS, "endsAt"),
});
export type ContestsQuery = z.infer<typeof contestsQuerySchema>;

export const contestSummarySchema = z.object({
  code: z.string(),
  name: z.string().nullable(),
  visibility: z.enum(CONTEST_VISIBILITIES),
  language: z.enum(LANGUAGE_CODES),
  host: playerSchema.nullable(),
  /** Players with at least one verified result. */
  participants: z.number().int().nonnegative(),
  /** Verified results submitted, every try counted. */
  finished: z.number().int().nonnegative(),
  startsAt: isoDateTime,
  endsAt: isoDateTime,
  /** The leader (the winner once it has ended); null until someone finishes. */
  leader: playerSchema.extend({ wpm: z.number() }).nullable(),
  /** The site's daily race (see `dailyContestCode`), not one a player created. */
  daily: z.boolean(),
  /** The site's weekly cup (see `weeklyContestCode`). */
  weekly: z.boolean(),
});
export type ContestSummary = z.infer<typeof contestSummarySchema>;

/** `GET /contests/stats`: the last 24 hours. */
export const contestStatsSchema = z.object({
  created: z.number().int().nonnegative(),
  /** Distinct players who finished a competition test. */
  participants: z.number().int().nonnegative(),
  finished: z.number().int().nonnegative(),
  averageParticipants: z.number().nonnegative(),
  /** The competition created in the period with the most players. */
  highest: z.object({ code: z.string().nullable(), participants: z.number().int() }),
});
export type ContestStats = z.infer<typeof contestStatsSchema>;

// --- Detail --------------------------------------------------------------------------------

export const contestStandingSchema = z.object({
  rank: z.number().int().positive(),
  player: playerSchema,
  wpm: z.number(),
  accuracy: z.number(),
  correctChars: z.number().int(),
  incorrectChars: z.number().int(),
  correctWords: z.number().int(),
  wrongWords: z.number().int(),
  attempts: z.number().int(),
  bestAt: isoDateTime,
});
export type ContestStanding = z.infer<typeof contestStandingSchema>;

/** The most standings a competition page lists; the viewer's own row is always included. */
export const CONTEST_STANDINGS_MAX = 100;

export const contestDetailSchema = contestSummarySchema.extend({
  durationHours: z.number().int(),
  ended: z.boolean(),
  standings: z.array(contestStandingSchema),
  /** The viewer's own standing (also when it falls outside the listed rows); null if none yet. */
  you: contestStandingSchema.nullable(),
  /** The viewer created it. */
  isHost: z.boolean(),
});
export type ContestDetail = z.infer<typeof contestDetailSchema>;

// --- Create and play -----------------------------------------------------------------------

export const createContestSchema = z
  .object({
    language: z.enum(LANGUAGE_CODES),
    visibility: z.enum(CONTEST_VISIBILITIES).default("PUBLIC"),
    durationHours: z
      .union(CONTEST_DURATIONS_HOURS.map((hours) => z.literal(hours)))
      .default(PUBLIC_CONTEST_HOURS),
    name: z.string().trim().max(CONTEST_NAME_MAX).optional(),
  })
  .refine(
    (value) => value.visibility === "PRIVATE" || value.durationHours === PUBLIC_CONTEST_HOURS,
    { path: ["durationHours"], error: "Public competitions run for 24 hours" },
  );
export type CreateContestRequest = z.input<typeof createContestSchema>;

/** `POST /contests/:code/start`: an issued test of the competition's text. */
export const contestSessionSchema = z.object({
  attemptId: z.uuid(),
  seed: z.number().int(),
  setup: testSetupSchema,
  expiresAt: isoDateTime,
  contest: z.object({ code: z.string(), endsAt: isoDateTime }),
});
export type ContestSession = z.infer<typeof contestSessionSchema>;

/** What a submission did to the player's standing (in the test submission response). */
export const contestOutcomeSchema = z.object({
  code: z.string(),
  /** Counted: verified and submitted before the competition ended. */
  counted: z.boolean(),
  /** This result is the player's new best. */
  improved: z.boolean(),
  rank: z.number().int().positive().nullable(),
  bestWpm: z.number().nullable(),
});
export type ContestOutcome = z.infer<typeof contestOutcomeSchema>;
