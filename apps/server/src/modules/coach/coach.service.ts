import {
  coachAdviceSchema,
  coachSummarySchema,
  type CoachNotice,
  type CoachReport,
  type CoachSummary,
} from "@typinglab/shared";

import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";
import { analyticsRepository } from "../analytics/analytics.repository.js";
import {
  aggregateMistakes,
  improvementDirection,
  usableTrend,
} from "../analytics/analytics.compute.js";
import { getProfile, getProgress } from "../practice/practice.service.js";
import { coachRepository } from "./coach.repository.js";
import { createCoachProvider, type CoachProvider } from "./coach.provider.js";
import { rulesAdvice } from "./coach.rules.js";
import { buildCoachSummary, summaryHash } from "./coach.summary.js";

const DAY_MS = 86_400_000;
const TREND_WINDOW_DAYS = 90;
const MISTAKES_ANALYSED = 300;
/** Below this many tests the AI coach isn't asked: there is too little to say. */
export const MIN_TESTS_FOR_AI = 3;

let provider: CoachProvider | null = createCoachProvider(env);

/** Tests swap in a fake provider (or none). */
export function setCoachProvider(next: CoachProvider | null): void {
  provider = next;
}

/** Concurrent refreshes for one user share a single provider call. */
const inFlight = new Map<string, Promise<CoachReport>>();

async function currentSummary(userId: string, now: Date): Promise<CoachSummary> {
  const scope = {
    userId,
    from: new Date(now.getTime() - TREND_WINDOW_DAYS * DAY_MS),
    to: now,
    mode: null,
  };
  const [profile, progress, period, mistakes] = await Promise.all([
    getProfile(userId, now),
    getProgress(userId, now),
    analyticsRepository.period(scope),
    analyticsRepository.recentMistakes(scope, MISTAKES_ANALYSED),
  ]);
  const raw = usableTrend(period.wpm_per_week, period.tests, period.span_days);
  const wpmPerWeek = raw === null ? null : Math.round(raw * 10) / 10;
  return buildCoachSummary({
    profile,
    trend: { direction: improvementDirection(wpmPerWeek), wpmPerWeek },
    errors: aggregateMistakes(mistakes, 6),
    practice: progress.modes,
  });
}

async function usage(userId: string, now: Date) {
  const used = await coachRepository.countAiSince(userId, new Date(now.getTime() - DAY_MS));
  return {
    enabled: provider !== null,
    dailyLimit: env.AI_COACH_DAILY_LIMIT,
    remainingToday: Math.max(0, env.AI_COACH_DAILY_LIMIT - used),
  };
}

function toReport(
  stored: { source: "AI" | "RULES"; summary: unknown; advice: unknown; createdAt: Date },
  ai: CoachReport["ai"],
  notice: CoachNotice | null,
): CoachReport {
  return {
    advice: coachAdviceSchema.parse(stored.advice),
    source: stored.source === "AI" ? "ai" : "rules",
    generatedAt: stored.createdAt.toISOString(),
    summary: coachSummarySchema.parse(stored.summary),
    ai,
    notice,
  };
}

async function saveRules(userId: string, summary: CoachSummary, hash: string) {
  return coachRepository.create({
    userId,
    source: "RULES",
    provider: null,
    model: null,
    summaryHash: hash,
    summary,
    advice: rulesAdvice(summary),
    inputTokens: null,
    outputTokens: null,
  });
}

/** Why the rules coach is answering without an AI attempt, or null if AI may be asked. */
function rulesNotice(summary: CoachSummary): CoachNotice | null {
  if (summary.tests < MIN_TESTS_FOR_AI) return "not-enough-data";
  if (!provider) return "ai-disabled";
  return null;
}

/**
 * The current advice. Never calls an AI provider (that only happens on an explicit
 * refresh): returns the latest report while its data is current, otherwise fresh
 * rules-based advice.
 */
export async function getReport(userId: string, now = new Date()): Promise<CoachReport> {
  const summary = await currentSummary(userId, now);
  const hash = summaryHash(summary);
  const [latest, ai] = await Promise.all([coachRepository.latest(userId), usage(userId, now)]);
  if (latest?.summaryHash === hash) {
    return toReport(latest, ai, latest.source === "AI" ? null : rulesNotice(summary));
  }
  return toReport(await saveRules(userId, summary, hash), ai, rulesNotice(summary));
}

/**
 * Asks the AI coach, within the limits: enough data, a configured provider, the daily
 * allowance, and only when the data changed since the last AI report. Any failure falls
 * back to the rules coach, so the user always gets advice.
 */
export function refreshReport(userId: string, now = new Date()): Promise<CoachReport> {
  const pending = inFlight.get(userId);
  if (pending) return pending;
  const request = refresh(userId, now).finally(() => inFlight.delete(userId));
  inFlight.set(userId, request);
  return request;
}

async function refresh(userId: string, now: Date): Promise<CoachReport> {
  const summary = await currentSummary(userId, now);
  const hash = summaryHash(summary);
  const ai = await usage(userId, now);

  const blocked = rulesNotice(summary);
  if (blocked || !provider) {
    return toReport(await saveRules(userId, summary, hash), ai, blocked ?? "ai-disabled");
  }

  const latestAi = await coachRepository.latestAi(userId);
  if (latestAi?.summaryHash === hash) return toReport(latestAi, ai, "unchanged");
  if (ai.remainingToday === 0) {
    return toReport(await saveRules(userId, summary, hash), ai, "daily-limit");
  }

  try {
    const generation = await provider.generate(summary);
    const stored = await coachRepository.create({
      userId,
      source: "AI",
      provider: provider.id,
      model: provider.model,
      summaryHash: hash,
      summary,
      advice: generation.advice,
      inputTokens: generation.usage.inputTokens,
      outputTokens: generation.usage.outputTokens,
    });
    return toReport(stored, { ...ai, remainingToday: ai.remainingToday - 1 }, null);
  } catch (error) {
    // Logged without the summary: no user data in logs.
    logger.warn("AI coach unavailable; using the rules coach", {
      provider: provider.id,
      error: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
    });
    return toReport(await saveRules(userId, summary, hash), ai, "ai-unavailable");
  }
}
