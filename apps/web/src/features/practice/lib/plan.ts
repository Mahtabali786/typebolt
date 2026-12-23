import {
  PRACTICE_MODE_INFO,
  type CoachAdvice,
  type KeyPlan,
  type LanguageCode,
  type PerformanceProfile,
  type PracticeMode,
  type PracticeProgress,
  type TimelinePoint,
} from "@typinglab/shared";

import type { DrillChoice } from "../api";

/** Letters a plan can drill (the server takes at most six). */
export const PLAN_KEYS_MAX = 6;

/** The letters in `?keys=fjk`: lower case, each once, letters only. */
export function keysFromParam(value: string | null): string[] {
  if (!value) return [];
  const letters = Array.from(value.toLowerCase()).filter((char) => /^\p{L}$/u.test(char));
  return [...new Set(letters)].slice(0, PLAN_KEYS_MAX);
}

/** "B", "B and R", "B, R, L and J". */
export function listKeys(keys: readonly string[]): string {
  const shown = keys.map((key) => key.toUpperCase());
  return shown.length > 1
    ? `${shown.slice(0, -1).join(", ")} and ${shown.at(-1) ?? ""}`
    : (shown[0] ?? "");
}

export interface PlanStep extends DrillChoice {
  title: string;
  minutes: number;
}

const step = (choice: DrillChoice & { minutes: number }): PlanStep => ({
  ...choice,
  title: PRACTICE_MODE_INFO[choice.mode].title,
});

/**
 * The next session's drills. With keys: the plan built from how they do. Without (no tests
 * yet, or every key meets the benchmark): the profile's top recommendations.
 */
export function planSteps(
  plan: KeyPlan | null,
  profile: PerformanceProfile | undefined,
  language?: LanguageCode,
): PlanStep[] {
  if (plan) return plan.steps.map((entry) => step({ ...entry, language }));
  const modes: PracticeMode[] = (profile?.recommendedModes ?? []).filter(
    (mode) => mode !== "daily",
  );
  const chosen: PracticeMode[] = modes.length > 0 ? modes.slice(0, 2) : ["accuracy", "speed"];
  return chosen.map((mode) => step({ mode, minutes: 2, language }));
}

/** Share of a mode's drills that passed (0–1), and how many there were. */
export function modePassRate(
  progress: PracticeProgress | undefined,
  mode: PracticeMode,
): { rate: number; sessions: number } {
  const entry = progress?.modes.find((item) => item.mode === mode);
  if (!entry || entry.sessions === 0) return { rate: 0, sessions: 0 };
  return { rate: entry.passed / entry.sessions, sessions: entry.sessions };
}

export interface SpeedSummary {
  latest: number | null;
  average: number | null;
  /** Change from the first to the last week of the period, as a share (0.05 = +5%). */
  trend: number | null;
}

export function speedSummary(timeline: readonly TimelinePoint[]): SpeedSummary {
  if (timeline.length === 0) return { latest: null, average: null, trend: null };
  const totalTests = timeline.reduce((sum, point) => sum + point.tests, 0);
  const average =
    timeline.reduce((sum, point) => sum + point.averageWpm * point.tests, 0) / totalTests;
  const latest = timeline.at(-1)?.averageWpm ?? null;
  // Average of the first and the last few points, so one odd day doesn't swing it.
  const span = Math.max(1, Math.min(3, Math.floor(timeline.length / 2)));
  const mean = (points: readonly TimelinePoint[]) =>
    points.reduce((sum, point) => sum + point.averageWpm, 0) / points.length;
  const first = mean(timeline.slice(0, span));
  const last = mean(timeline.slice(-span));
  const trend = timeline.length >= 2 && first > 0 ? (last - first) / first : null;
  return { latest, average, trend };
}

export interface PlanDay {
  day: number;
  /** "Mon", "Tue" … */
  label: string;
  focus: string;
  mode: PracticeMode;
  minutes: number;
  /** That day's drill was practised (on or after that day). */
  done: boolean;
  today: boolean;
}

const dayStart = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/**
 * The coach's plan as days of the week, from the day it was written. A day is done once
 * its mode has been practised on or after that day.
 */
export function planDays(
  plan: CoachAdvice["plan"],
  generatedAt: string,
  progress: PracticeProgress | undefined,
  now = new Date(),
  limit = 5,
): PlanDay[] {
  const start = dayStart(new Date(generatedAt));
  const today = dayStart(now).getTime();
  return [...plan]
    .sort((a, b) => a.day - b.day)
    .slice(0, limit)
    .map((entry) => {
      const date = new Date(start);
      date.setDate(start.getDate() + entry.day - 1);
      const last = progress?.modes.find((item) => item.mode === entry.mode)?.lastPractisedAt;
      return {
        day: entry.day,
        label: date.toLocaleDateString(undefined, { weekday: "short" }),
        focus: entry.focus,
        mode: entry.mode,
        minutes: entry.minutes,
        done: last ? dayStart(new Date(last)).getTime() >= date.getTime() : false,
        today: date.getTime() === today,
      };
    });
}
