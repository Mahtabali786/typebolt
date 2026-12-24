import { randomInt } from "node:crypto";

import {
  CONTEST_CODE_LENGTH,
  CONTEST_CREATE_LIMIT_PER_DAY,
  CONTEST_STANDINGS_MAX,
  CONTEST_TEST_SECONDS,
  dailyContestCode,
  weeklyContestCode,
  cupWeekStart,
  LANGUAGE_CODES,
  LANGUAGES,
  MAX_SEED,
  normalizeSetup,
  testSetupSchema,
  type ContestDetail,
  type ContestPlayer,
  type ContestSession,
  type ContestStanding,
  type ContestStats,
  type ContestSummary,
  type ContestsQuery,
  type LanguageCode,
  type TestSetup,
  type createContestSchema,
} from "@typinglab/shared";
import type { z } from "zod";

import { Prisma } from "../../generated/prisma/client.js";
import { HttpError } from "../../utils/http-error.js";
import { toPage } from "../../utils/http/pagination.js";
import type { Page } from "../../utils/http/response.js";
import { scheduledContests } from "./contests.cache.js";
import { issueAttempt } from "../tests/tests.service.js";
import {
  contestsRepository,
  type ContestRow,
  type EntryRow,
  type PlayerRow,
} from "./contests.repository.js";

/**
 * Typing competitions (contest.prisma): open one-minute tests that run for a day, or three
 * or seven days when private. Everyone types the same text (one seed per competition) as
 * often as they like; submissions keep each player's best verified result (tests.repository).
 */

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const CODE_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

const player = (user: PlayerRow): ContestPlayer => ({
  username: user.username,
  displayName: user.profile?.displayName ?? user.username,
  avatarUrl: user.profile?.avatarUrl ?? null,
});

const languageOf = (code: string): LanguageCode =>
  (LANGUAGE_CODES as readonly string[]).includes(code) ? (code as LanguageCode) : "en";

function summary(row: ContestRow, leader: EntryRow | undefined): ContestSummary {
  return {
    code: row.code,
    name: row.name,
    visibility: row.visibility,
    language: languageOf(row.languageCode),
    host: row.host ? player(row.host) : null,
    participants: row.participants,
    finished: row.finished,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    leader: leader ? { ...player(leader.user), wpm: leader.wpm } : null,
    daily: isDaily(row),
    weekly: row.hostId === null && row.code === weeklyContestCode(row.languageCode, row.startsAt),
  };
}

/** The site's daily race: no host, and the fixed code of its language and day. */
function isDaily(row: ContestRow): boolean {
  return row.hostId === null && row.code === dailyContestCode(row.languageCode, row.startsAt);
}

/**
 * Today's daily race in a language (UTC day), opened the first time anyone asks: one text
 * for everyone, best verified result ranked, ending at midnight UTC.
 */
export async function getDailyContest(
  language: LanguageCode,
  now = new Date(),
): Promise<ContestSummary> {
  const startsAt = new Date(Math.floor(now.getTime() / DAY_MS) * DAY_MS);
  return scheduledContest(
    dailyContestCode(language, startsAt),
    `Daily race · ${LANGUAGES[language].name}`,
    language,
    startsAt,
    DAY_MS,
    now,
  );
}

/** This week's cup in a language (Monday to Monday, UTC): the daily race's longer cousin. */
export async function getWeeklyContest(
  language: LanguageCode,
  now = new Date(),
): Promise<ContestSummary> {
  const startsAt = cupWeekStart(now);
  return scheduledContest(
    weeklyContestCode(language, startsAt),
    `Weekly cup · ${LANGUAGES[language].name}`,
    language,
    startsAt,
    7 * DAY_MS,
    now,
  );
}

/** A competition the site runs on a schedule: opened once, by whoever asks first. */
function scheduledContest(
  ...args: Parameters<typeof loadScheduledContest>
): Promise<ContestSummary> {
  return scheduledContests.get(args[0], () => loadScheduledContest(...args));
}

async function loadScheduledContest(
  code: string,
  name: string,
  language: LanguageCode,
  startsAt: Date,
  lengthMs: number,
  now: Date,
): Promise<ContestSummary> {
  const row =
    (await contestsRepository.findByCode(code)) ??
    (await contestsRepository.createOnce({
      code,
      name,
      visibility: "PUBLIC",
      hostId: null,
      languageCode: language,
      setup: contestSetup(language),
      seed: randomInt(0, MAX_SEED + 1),
      startsAt,
      endsAt: new Date(startsAt.getTime() + lengthMs),
      createdAt: now,
    }));
  const [leader] = await contestsRepository.leaders([row.id]);
  return summary(row, leader?.contestId === row.id ? leader : undefined);
}

function standing(entry: EntryRow, rank: number): ContestStanding {
  return {
    rank,
    player: player(entry.user),
    wpm: entry.wpm,
    accuracy: entry.accuracy,
    correctChars: entry.correctChars,
    incorrectChars: entry.incorrectChars,
    correctWords: entry.correctWords,
    wrongWords: entry.wrongWords,
    attempts: entry.attempts,
    bestAt: entry.bestAt.toISOString(),
  };
}

/** The text everyone types: a minute of the language's most common words. */
export function contestSetup(language: LanguageCode): TestSetup {
  return normalizeSetup(
    testSetupSchema.parse({
      mode: "time",
      seconds: CONTEST_TEST_SECONDS,
      wordSet: "common",
      difficulty: "easy",
      language,
    }),
  );
}

function newCode(): string {
  let code = "";
  for (let index = 0; index < CONTEST_CODE_LENGTH; index += 1) {
    code += CODE_ALPHABET.charAt(randomInt(0, CODE_ALPHABET.length));
  }
  return code;
}

function storedSetup(row: ContestRow): TestSetup {
  const parsed = testSetupSchema.safeParse(row.setup);
  return parsed.success ? normalizeSetup(parsed.data) : contestSetup(languageOf(row.languageCode));
}

/** Competitions keep standings under players' names: they need an account. */
async function refuseGuests(userId: string): Promise<void> {
  if (await contestsRepository.isGuest(userId)) {
    throw new HttpError("FORBIDDEN", "Create a free account to take part in competitions");
  }
}

async function findOrThrow(code: string): Promise<ContestRow> {
  const row = await contestsRepository.findByCode(code);
  if (!row) throw HttpError.notFound("Competition");
  return row;
}

export async function listContests(
  query: ContestsQuery,
  now = new Date(),
): Promise<Page<ContestSummary>> {
  const { rows, total } = await contestsRepository.listRunning(query, now);
  const leaders = await contestsRepository.leaders(rows.map((row) => row.id));
  return toPage(
    rows.map((row) =>
      summary(
        row,
        leaders.find((leader) => leader.contestId === row.id),
      ),
    ),
    total,
    query,
  );
}

export async function contestStats(now = new Date()): Promise<ContestStats> {
  const { created, finished, participants } = await contestsRepository.statsSince(
    new Date(now.getTime() - DAY_MS),
  );
  const top = created.reduce<(typeof created)[number] | null>(
    (best, row) => (!best || row.participants > best.participants ? row : best),
    null,
  );
  const sum = created.reduce((total, row) => total + row.participants, 0);
  return {
    created: created.length,
    participants,
    finished,
    averageParticipants: created.length > 0 ? Math.round((sum / created.length) * 10) / 10 : 0,
    // A private competition's link is never handed out.
    highest: {
      code: top?.visibility === "PUBLIC" ? top.code : null,
      participants: top?.participants ?? 0,
    },
  };
}

export async function getContest(
  code: string,
  userId: string | undefined,
  now = new Date(),
): Promise<ContestDetail> {
  const row = await findOrThrow(code);
  const entries = await contestsRepository.standings(row.id, CONTEST_STANDINGS_MAX);
  const standings = entries.map((entry, index) => standing(entry, index + 1));
  let you: ContestStanding | null = null;
  if (userId) {
    const listed = entries.findIndex((entry) => entry.userId === userId);
    if (listed >= 0) {
      you = standings[listed] ?? null;
    } else {
      const mine = await contestsRepository.findEntry(row.id, userId);
      if (mine) {
        you = standing(
          mine,
          (await contestsRepository.countAhead(row.id, mine.wpm, mine.bestAt)) + 1,
        );
      }
    }
  }
  return {
    ...summary(row, entries[0]),
    durationHours: Math.round((row.endsAt.getTime() - row.startsAt.getTime()) / HOUR_MS),
    ended: row.endsAt.getTime() <= now.getTime(),
    standings,
    you,
    isHost: !!userId && row.hostId === userId,
  };
}

export async function createContest(
  userId: string,
  input: z.output<typeof createContestSchema>,
  now = new Date(),
): Promise<ContestSummary> {
  await refuseGuests(userId);
  const recent = await contestsRepository.countCreatedBy(userId, new Date(now.getTime() - DAY_MS));
  if (recent >= CONTEST_CREATE_LIMIT_PER_DAY) {
    throw new HttpError(
      "RATE_LIMITED",
      `You can create up to ${String(CONTEST_CREATE_LIMIT_PER_DAY)} competitions a day`,
    );
  }
  const setup = contestSetup(input.language);
  // A clash on the random code is vanishingly rare; try a few times before giving up.
  for (let tries = 0; tries < 5; tries += 1) {
    try {
      const row = await contestsRepository.create({
        code: newCode(),
        name: input.name === undefined || input.name === "" ? null : input.name,
        visibility: input.visibility,
        hostId: userId,
        languageCode: input.language,
        setup,
        seed: randomInt(0, MAX_SEED + 1),
        startsAt: now,
        endsAt: new Date(now.getTime() + input.durationHours * HOUR_MS),
        createdAt: now,
      });
      return summary(row, undefined);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") continue;
      throw error;
    }
  }
  throw new HttpError("SERVICE_UNAVAILABLE", "Couldn't create the competition, please try again");
}

/** Issues the competition's text as a test. Every try types the same words. */
export async function startContest(
  userId: string,
  code: string,
  now = new Date(),
): Promise<ContestSession> {
  const row = await findOrThrow(code);
  await refuseGuests(userId);
  if (row.endsAt.getTime() <= now.getTime()) {
    throw new HttpError("CONFLICT", "This competition has ended");
  }
  const issued = await issueAttempt(
    userId,
    storedSetup(row),
    row.seed,
    { context: "CONTEST", contestId: row.id },
    now,
  );
  return { ...issued, contest: { code: row.code, endsAt: row.endsAt.toISOString() } };
}
