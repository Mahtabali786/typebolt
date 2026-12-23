import { z } from "zod";

import { MAX_SEED } from "../constants/typing.js";
import { testSetupSchema } from "../text/setup.js";
import { xpGainSchema } from "./achievements.js";
import { isoDateTime } from "./api.js";
import { examOutcomeSchema, lessonOutcomeSchema } from "./academy.js";
import { challengeOutcomeSchema } from "./challenges.js";
import { contestOutcomeSchema } from "./contests.js";
import { practiceOutcomeSchema } from "./practice.js";

/** Test issuing, submission and sharing (docs/API.md). */

// --- Issue -------------------------------------------------------------------------------

export const issueTestRequestSchema = z.strictObject({
  setup: testSetupSchema,
  /** Optional, to retry the same text; otherwise the server chooses. */
  seed: z.number().int().min(0).max(MAX_SEED).optional(),
});
export type IssueTestRequest = z.infer<typeof issueTestRequestSchema>;

export const issuedTestSchema = z.object({
  attemptId: z.uuid(),
  seed: z.number().int(),
  /** The setup as the server normalised it; the client builds the text from it and the seed. */
  setup: testSetupSchema,
  expiresAt: isoDateTime,
});
export type IssuedTest = z.infer<typeof issuedTestSchema>;

// --- Submit ------------------------------------------------------------------------------

const timestamp = z.number().min(0).max(1e12);

/** The engine's event log, validated before replay (bounded to keep re-scoring cheap). */
export const engineEventSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("insert"), text: z.string().min(1).max(200), at: timestamp }),
  z.strictObject({ type: z.literal("deleteBackward"), at: timestamp }),
  z.strictObject({ type: z.literal("deleteWordBackward"), at: timestamp }),
  z.strictObject({ type: z.literal("pause"), at: timestamp }),
  z.strictObject({ type: z.literal("resume"), at: timestamp }),
  z.strictObject({ type: z.literal("append"), text: z.string().min(1).max(10_000) }),
]);

export const INPUT_FLAGS = ["paste", "autocorrect", "untrusted"] as const;
export const MAX_SUBMITTED_EVENTS = 40_000;

export const submitTestRequestSchema = z.strictObject({
  events: z.array(engineEventSchema).min(1).max(MAX_SUBMITTED_EVENTS),
  flags: z.array(z.enum(INPUT_FLAGS)).max(INPUT_FLAGS.length).default([]),
});
export type SubmitTestRequest = z.infer<typeof submitTestRequestSchema>;

/** Tests a visitor typed before signing up, kept in their browser and moved to the account. */
export const MAX_GUEST_TESTS = 20;
export const importGuestTestsRequestSchema = z.strictObject({
  tests: z
    .array(
      z.strictObject({
        /** Made in the browser; becomes the attempt's id, so a repeated request adds nothing. */
        id: z.uuid(),
        setup: testSetupSchema,
        seed: z.number().int().min(0).max(MAX_SEED),
        finishedAt: isoDateTime,
        events: z.array(engineEventSchema).min(1).max(MAX_SUBMITTED_EVENTS),
      }),
    )
    .min(1)
    .max(MAX_GUEST_TESTS),
});
export type ImportGuestTestsRequest = z.infer<typeof importGuestTestsRequestSchema>;
export type GuestTestUpload = ImportGuestTestsRequest["tests"][number];

export const importedGuestTestsSchema = z.object({ imported: z.number().int() });
export type ImportedGuestTests = z.infer<typeof importedGuestTestsSchema>;

export const attemptParamsSchema = z.object({ attemptId: z.uuid() });

export const resultSummarySchema = z.object({
  wpm: z.number(),
  rawWpm: z.number(),
  accuracy: z.number(),
  consistency: z.number(),
  correctChars: z.number().int(),
  incorrectChars: z.number().int(),
  extraChars: z.number().int(),
  missedChars: z.number().int(),
  errors: z.number().int(),
  wordsCompleted: z.number().int(),
  durationMs: z.number().int(),
});
export type ResultSummary = z.infer<typeof resultSummarySchema>;

export const INTEGRITY_STATUSES = ["PENDING", "VERIFIED", "FLAGGED"] as const;

export const submittedTestSchema = z.object({
  attemptId: z.uuid(),
  /** The official, server-computed result. */
  result: resultSummarySchema,
  personalBest: z.object({
    /** False for custom text and for flagged results. */
    comparable: z.boolean(),
    isNew: z.boolean(),
    previous: z
      .object({ wpm: z.number(), accuracy: z.number(), achievedAt: isoDateTime })
      .nullable(),
  }),
  integrity: z.object({ status: z.enum(INTEGRITY_STATUSES), flags: z.array(z.string()) }),
  /** The drill verdict, for practice sessions; null for regular tests. */
  practice: practiceOutcomeSchema.nullable(),
  /** The exercise verdict and lesson progress, for academy lessons. */
  lesson: lessonOutcomeSchema.nullable(),
  /** The pass/fail verdict, for examinations. */
  exam: examOutcomeSchema.nullable(),
  /** The verdict and XP, for daily and weekly challenges. */
  challenge: challengeOutcomeSchema.nullable(),
  /** The standing it earned, for typing competitions. */
  contest: contestOutcomeSchema.nullable(),
  /** Achievements this result unlocked. */
  achievements: z.array(z.object({ code: z.string(), name: z.string() })).default([]),
  /** XP the result earned and the new total; null when nothing was earned (flagged, guest). */
  progression: xpGainSchema.nullable().default(null),
});
export type SubmittedTest = z.infer<typeof submittedTestSchema>;

// --- Share -------------------------------------------------------------------------------

export const sharedResultSchema = z.object({ attemptId: z.uuid(), sharedAt: isoDateTime });

/** A public result card: only what the owner chose to share; nothing private. */
export const publicResultCardSchema = z.object({
  attemptId: z.uuid(),
  label: z.string(),
  wpm: z.number(),
  rawWpm: z.number(),
  accuracy: z.number(),
  consistency: z.number(),
  durationMs: z.number().int(),
  completedAt: isoDateTime,
  typist: z.object({
    username: z.string(),
    displayName: z.string(),
    avatarUrl: z.string().nullable(),
  }),
});
export type PublicResultCard = z.infer<typeof publicResultCardSchema>;
