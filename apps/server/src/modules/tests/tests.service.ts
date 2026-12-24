import { randomInt } from "node:crypto";
import { promisify } from "node:util";
import { gzip } from "node:zlib";

import {
  buildTest,
  challengeCriteriaSchema,
  configKeyFor,
  countsForRecords,
  describeSetup,
  drillPassed,
  examCriteriaSchema,
  judgeExam,
  lowercaseChangesText,
  MAX_SEED,
  meetsChallengeCriteria,
  normalizeSetup,
  practiceModeFromSlug,
  REPEATED_KEY_MODES,
  replayEvents,
  testSetupSchema,
  type ChallengeOutcome,
  type EngineEvent,
  type ExamOutcome,
  type IssuedTest,
  type IssueTestRequest,
  type PracticeOutcome,
  type PublicResultCard,
  type SubmittedTest,
  type SubmitTestRequest,
  type TestSetup,
  type TypingResult,
} from "@typinglab/shared";

import type { TestMode, TestVariant } from "../../generated/prisma/client.js";
import type { AuthContext } from "../../types/auth.js";
import { HttpError } from "../../utils/http-error.js";
import { logger } from "../../utils/logger.js";
import { recordLessonAttempt } from "../academy/academy.progress.js";
import { awardForTest } from "../achievements/achievements.engine.js";
import { scheduledContests } from "../contests/contests.cache.js";
import {
  checkCompetitionSubmission,
  isRankedAttempt,
  reportCompetitionResult,
} from "../race/race.results.js";
import { assessIntegrity, GUEST_IMPORT_FLAG, reviewRhythm } from "./tests.integrity.js";
import { testsRepository, type CompletedAttempt, type IssueOptions } from "./tests.repository.js";

const gzipAsync = promisify(gzip);

/** Issued tests stay open this long beyond their duration (words modes: from issue). */
const SUBMISSION_GRACE_MS = 15 * 60_000;
/** Keystroke logs are kept this long unless they back a personal record or need review. */
export const REPLAY_RETENTION_MS = 90 * 86_400_000;
/** Configuration key stored for tests that are never compared (custom text). */
const NOT_COMPARABLE = "custom";

const MODE: Record<TestSetup["mode"], TestMode> = {
  time: "TIME",
  words: "WORDS",
  paragraph: "QUOTE",
  code: "CODE",
  custom: "CUSTOM",
};

/** The single most significant variant (the full setup is stored alongside). */
function variantOf(setup: TestSetup): TestVariant {
  const byChallenge = {
    reverse: "REVERSE",
    memory: "MEMORY",
    blind: "BLIND",
    "no-backspace": "NO_BACKSPACE",
  } as const;
  if (setup.challenge !== "standard") return byChallenge[setup.challenge];
  if (setup.wordSet === "long") return "LONG_WORDS";
  if (setup.wordSet === "alternating") return "ALTERNATING_HANDS";
  if (setup.wordSet === "numpad") return "NUMPAD";
  if (setup.difficulty === "hard") return "DIFFICULT_WORDS";
  // Letter case changed either way: not the standard test the leaderboards compare.
  if (setup.capitalization || lowercaseChangesText(setup)) return "CAPITALIZATION";
  return "STANDARD";
}

/** Issues a test: the server records exactly which text (setup + seed) the user will type. */
export async function issueTest(
  auth: AuthContext,
  request: IssueTestRequest,
  now = new Date(),
): Promise<IssuedTest> {
  const setup = normalizeSetup(request.setup);
  return issueAttempt(
    auth.userId,
    setup,
    request.seed ?? randomInt(0, MAX_SEED + 1),
    {
      context: "TEST",
    },
    now,
  );
}

/**
 * Creates the test and attempt for a validated setup. Used directly by practice, whose
 * drills are server-generated custom texts with an exercise attached.
 */
export async function issueAttempt(
  userId: string,
  setup: TestSetup,
  seed: number,
  options: IssueOptions,
  now = new Date(),
  extraLifetimeMs = 0,
): Promise<IssuedTest> {
  const built = buildTest(setup, seed);
  const limitSeconds = setup.mode === "time" ? setup.seconds : setup.timeLimitSeconds;
  const lifetimeMs = limitSeconds * 1000 + SUBMISSION_GRACE_MS + extraLifetimeMs;

  const attempt = await testsRepository.createIssuedTest(
    {
      userId,
      mode: MODE[setup.mode],
      variant: variantOf(setup),
      languageCode: setup.language,
      durationSeconds: setup.mode === "time" ? setup.seconds : null,
      wordCount: setup.mode === "words" ? setup.wordCount : null,
      punctuation: setup.punctuation,
      numbers: setup.numbers,
      seed,
      content: built.engine.text,
      configKey: configKeyFor(setup) ?? NOT_COMPARABLE,
      setup,
      expiresAt: new Date(now.getTime() + lifetimeMs),
    },
    options,
  );
  return { attemptId: attempt.id, seed, setup, expiresAt: attempt.expiresAt.toISOString() };
}

/** What a scored test stores: its result, keystroke log, mistakes and per-key statistics. */
export async function scoredAttempt(
  setup: TestSetup,
  result: TypingResult,
  events: readonly EngineEvent[],
  completedAt: Date,
  retainUntil: Date | null,
): Promise<Pick<CompletedAttempt, "result" | "replay" | "mistakes" | "stats">> {
  return {
    result: {
      wpm: result.wpm,
      rawWpm: result.rawWpm,
      accuracy: result.accuracy,
      consistency: result.consistency,
      correctChars: result.correctChars,
      incorrectChars: result.incorrectChars,
      extraChars: result.extraChars,
      missedChars: result.missedChars,
      durationMs: Math.round(result.durationMs),
      speedSamples: result.history.map((sample) => ({ ...sample })),
      // Plain objects: Prisma's JSON input type needs index-signature-compatible values.
      keyStats: Object.fromEntries(
        Object.entries(result.keyStats).map(([key, stat]) => [key, { ...stat }]),
      ),
    },
    replay: { keystrokes: new Uint8Array(await gzipAsync(JSON.stringify(events))), retainUntil },
    mistakes: result.mistakes.slice(0, 500).map((mistake) => ({
      wordIndex: mistake.wordIndex,
      expectedWord: mistake.expected,
      typedWord: mistake.typed,
    })),
    stats: {
      day: new Date(completedAt.toISOString().slice(0, 10)),
      languageCode: setup.language,
      mode: MODE[setup.mode],
      keys: result.keyStats,
      bigrams: result.bigramStats,
    },
  };
}

/**
 * Text appended during a time test must be exactly what the generator produces next for
 * this setup and seed — otherwise a client could append easier text than it was given.
 */
export function appendsMatch(
  events: readonly EngineEvent[],
  moreText: (() => string) | undefined,
): boolean {
  for (const event of events) {
    if (event.type !== "append") continue;
    if (!moreText || event.text !== moreText()) return false;
  }
  return true;
}

/**
 * Accepts a finished test: replays the event log through the shared engine against the
 * text the server issued, so the stored score is the server's, never the client's.
 */
export async function submitTest(
  auth: AuthContext,
  attemptId: string,
  input: SubmitTestRequest,
  now = new Date(),
): Promise<SubmittedTest> {
  const attempt = await testsRepository.findAttemptForSubmission(attemptId);
  if (attempt?.userId !== auth.userId) throw HttpError.notFound("Test");
  if (attempt.status !== "IN_PROGRESS")
    throw new HttpError("CONFLICT", "This test was already submitted");
  if (attempt.expiresAt.getTime() < now.getTime()) {
    await testsRepository.markAbandoned(attemptId);
    throw new HttpError("BAD_REQUEST", "This test has expired");
  }

  const setup = testSetupSchema.parse(attempt.test.setup);
  const built = buildTest(setup, attempt.test.seed ?? 0);
  if (!appendsMatch(input.events, built.moreText)) {
    throw new HttpError("VALIDATION_FAILED", "The event log does not match the issued test");
  }
  const engine = replayEvents(built.engine, input.events);
  if (engine.status !== "finished") {
    throw new HttpError("VALIDATION_FAILED", "The event log does not complete the test");
  }
  const result = engine.result();
  // Every keystroke at the same instant: nothing to measure speed against.
  if (result.durationMs <= 0) {
    throw new HttpError("VALIDATION_FAILED", "The test finished too quickly to be scored");
  }

  const flags = assessIntegrity({
    result,
    events: input.events,
    clientFlags: input.flags,
    wallClockMs: now.getTime() - attempt.startedAt.getTime(),
  });
  // Races also compare the submission with the keystrokes streamed live.
  if (attempt.context === "COMPETITION") {
    flags.push(
      ...checkCompetitionSubmission({ attemptId, userId: auth.userId, events: input.events }),
    );
  }
  const verified = flags.length === 0;
  // Ranked races: an unusual rhythm asks a moderator to look; the result itself stands.
  const review =
    verified && attempt.context === "COMPETITION" && isRankedAttempt(attemptId)
      ? reviewRhythm(input.events)
      : [];

  const configKey = attempt.test.configKey;
  const comparable = configKey !== NOT_COMPARABLE && verified;
  const previous = comparable
    ? await testsRepository.findPersonalRecord(auth.userId, configKey)
    : null;
  // A junk run (mashing, nearly every letter wrong) is saved but earns no record, XP or badge.
  const counted = countsForRecords(result);
  const isNew = comparable && counted && (!previous || result.wpm > previous.result.wpm);

  // Practice drills are judged against the targets set when they were generated.
  const exercise = attempt.exerciseAttempt;
  const mode = practiceModeFromSlug(exercise?.exercise.slug ?? null);
  const practice: PracticeOutcome | null =
    exercise && mode
      ? (() => {
          const targets = { wpm: exercise.targetWpm, accuracy: exercise.targetAccuracy ?? 0 };
          return {
            mode,
            level: exercise.difficultyLevel,
            targets,
            passed: verified && drillPassed(targets, result),
          };
        })()
      : null;

  // Lesson exercises: verified and on target. Progress is updated after saving.
  const lessonExercise = attempt.context === "LESSON" ? exercise : null;
  const lessonTargets = lessonExercise && {
    wpm: lessonExercise.targetWpm,
    accuracy: lessonExercise.targetAccuracy,
  };
  const lessonPassed = lessonTargets
    ? verified &&
      drillPassed({ wpm: lessonTargets.wpm, accuracy: lessonTargets.accuracy ?? 0 }, result)
    : null;

  // Exams: judged against the criteria frozen when the sitting was issued.
  const sitting = attempt.examAttempt;
  const exam: ExamOutcome | null = sitting
    ? (() => {
        const criteria = examCriteriaSchema.parse(sitting.criteria);
        // Finishing the text ends the test early; running out of time ends it at the limit.
        const completed = result.durationMs < criteria.durationSeconds * 1000;
        const verdict = judgeExam(criteria, { ...result, completed });
        return {
          slug: sitting.template.slug,
          // A flagged sitting never passes.
          passed: verified && verdict.passed,
          checks: verdict.checks,
        };
      })()
    : null;

  // Challenges: judged against the challenge's criteria as they are now; flagged runs fail.
  const challengeRow = attempt.challengeAttempt?.challenge ?? null;
  const challengeVerdict = challengeRow && {
    row: challengeRow,
    criteria: challengeCriteriaSchema.parse(challengeRow.criteria),
  };
  const challengePassed =
    !!challengeVerdict && verified && meetsChallengeCriteria(challengeVerdict.criteria, result);

  // Competitions: a verified result counts if its test was issued while the competition ran.
  const contestRow = attempt.contestAttempt?.contest ?? null;
  const contestCounted = !!contestRow && verified && attempt.startedAt < contestRow.endsAt;

  const saved = await testsRepository.saveCompletedAttempt({
    attemptId,
    userId: auth.userId,
    completedAt: now,
    integrityStatus: verified ? "VERIFIED" : "FLAGGED",
    integrityFlags: [...flags, ...review],
    // Logs behind a personal record or a flag are kept for review; others expire.
    ...(await scoredAttempt(
      setup,
      result,
      input.events,
      now,
      isNew || !verified || review.length > 0
        ? null
        : new Date(now.getTime() + REPLAY_RETENTION_MS),
    )),
    personalRecord: isNew ? { configKey } : null,
    exercisePassed: practice?.passed ?? lessonPassed,
    exam: exam && { passed: exam.passed, checks: exam.checks },
    challenge: challengeVerdict && {
      challengeId: challengeVerdict.row.id,
      passed: challengePassed,
      xpReward: challengeVerdict.row.xpReward,
    },
    contest:
      contestRow && contestCounted
        ? {
            contestId: contestRow.id,
            wpm: result.wpm,
            accuracy: result.accuracy,
            correctChars: result.correctChars,
            incorrectChars: result.incorrectChars,
            correctWords: result.wordsCompleted,
            wrongWords: result.mistakes.length,
          }
        : null,
  });
  if (!saved) throw new HttpError("CONFLICT", "This test was already submitted");
  if (review.length > 0) {
    await testsRepository
      .reportForReview(attemptId, auth.userId, review)
      .catch((error: unknown) => {
        logger.error("Could not open a rhythm review", { attemptId, error: String(error) });
      });
  }

  // Races rank the server-scored result; the race service ignores late or unknown attempts.
  if (attempt.context === "COMPETITION") {
    // The result is saved: race bookkeeping (ranking, ratings) must never fail its submission.
    await reportCompetitionResult({
      attemptId,
      userId: auth.userId,
      wpm: result.wpm,
      accuracy: result.accuracy,
      correctChars: result.correctChars,
      durationMs: result.durationMs,
      completed: setup.timeLimitSeconds === 0 || result.durationMs < setup.timeLimitSeconds * 1000,
      verified,
    }).catch((error: unknown) => {
      logger.error("Race bookkeeping failed after a saved result", {
        attemptId,
        error: error instanceof Error ? (error.stack ?? error.message) : String(error),
      });
    });
  }

  const lesson =
    lessonExercise?.exercise.lessonId && lessonTargets && lessonPassed !== null
      ? {
          exerciseId: lessonExercise.exercise.id,
          targets: lessonTargets,
          passed: lessonPassed,
          ...(await recordLessonAttempt({
            userId: auth.userId,
            lessonId: lessonExercise.exercise.lessonId,
            attemptId,
            wpm: result.wpm,
            passed: lessonPassed,
            now,
          })),
        }
      : null;

  const challenge: ChallengeOutcome | null = challengeVerdict && {
    challengeId: challengeVerdict.row.id,
    period: challengeVerdict.row.period,
    title: challengeVerdict.row.title,
    criteria: challengeVerdict.criteria,
    passed: challengePassed,
    xpAwarded: saved.challengeXp,
  };

  // Achievements and XP count verified runs that aren't junk.
  const awarded =
    verified && counted
      ? await awardForTest(
          auth.userId,
          {
            wpm: result.wpm,
            accuracy: result.accuracy,
            consistency: result.consistency,
            durationMs: result.durationMs,
            correctChars: result.correctChars,
            isPersonalBest: isNew,
            repeatedKeys: mode !== null && REPEATED_KEY_MODES.includes(mode),
          },
          now,
          { challenge: challengePassed, lesson: lesson?.passed === true },
        )
      : null;

  if (contestRow) scheduledContests.invalidate(contestRow.code);

  return {
    attemptId,
    achievements: awarded?.unlocked ?? [],
    progression: awarded?.xp ?? null,
    result: {
      wpm: result.wpm,
      rawWpm: result.rawWpm,
      accuracy: result.accuracy,
      consistency: result.consistency,
      correctChars: result.correctChars,
      incorrectChars: result.incorrectChars,
      extraChars: result.extraChars,
      missedChars: result.missedChars,
      errors: result.errors,
      wordsCompleted: result.wordsCompleted,
      durationMs: Math.round(result.durationMs),
    },
    personalBest: {
      comparable,
      isNew,
      previous: previous
        ? {
            wpm: previous.result.wpm,
            accuracy: previous.result.accuracy,
            achievedAt: previous.result.createdAt.toISOString(),
          }
        : null,
    },
    integrity: { status: verified ? "VERIFIED" : "FLAGGED", flags },
    practice,
    lesson,
    exam,
    challenge,
    contest: contestRow && {
      code: contestRow.code,
      counted: contestCounted,
      improved: saved.contest?.improved ?? false,
      rank: saved.contest?.rank ?? null,
      bestWpm: saved.contest?.bestWpm ?? null,
    },
  };
}

// --- Sharing -------------------------------------------------------------------------------

export async function setResultShared(auth: AuthContext, attemptId: string, shared: boolean) {
  const result = await testsRepository.findOwnedResult(attemptId, auth.userId);
  if (!result) throw HttpError.notFound("Result");
  if (shared && result.attempt.integrityStatus !== "VERIFIED") {
    throw new HttpError("CONFLICT", "Flagged results can't be shared");
  }
  if (shared && result.attempt.integrityFlags.includes(GUEST_IMPORT_FLAG)) {
    throw new HttpError("CONFLICT", "Tests typed before you signed up can't be shared");
  }
  const sharedAt = shared ? (result.sharedAt ?? new Date()) : null;
  const updated = await testsRepository.setShared(attemptId, sharedAt);
  return updated.sharedAt ? { attemptId, sharedAt: updated.sharedAt.toISOString() } : undefined;
}

/** The public card: performance and public identity only — no email, keystrokes or text. */
export async function getSharedCard(attemptId: string): Promise<PublicResultCard> {
  const card = await testsRepository.findSharedCard(attemptId);
  if (!card?.attempt.completedAt) throw HttpError.notFound("Result");
  const setup = testSetupSchema.safeParse(card.attempt.test.setup);
  return {
    attemptId: card.attemptId,
    label: setup.success ? describeSetup({ ...setup.data, customText: "" }) : "Typing test",
    wpm: card.wpm,
    rawWpm: card.rawWpm,
    accuracy: card.accuracy,
    consistency: card.consistency,
    durationMs: card.durationMs,
    completedAt: card.attempt.completedAt.toISOString(),
    typist: {
      username: card.attempt.user.username,
      displayName: card.attempt.user.profile?.displayName ?? card.attempt.user.username,
      avatarUrl: card.attempt.user.profile?.avatarUrl ?? null,
    },
  };
}
