"use client";

import {
  PRACTICE_MODE_INFO,
  type PerformanceProfile,
  type PracticeMode,
  type PracticeProgress,
} from "@typinglab/shared";

import type { ReactNode } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import { cx } from "@/lib/cx";

import type { DrillChoice } from "../api";

/** Letters a plan can drill (the server takes at most six). */
export const PLAN_KEYS_MAX = 6;

/** The letters in `?keys=fjk`: lower case, each once, letters only. */
export function keysFromParam(value: string | null): string[] {
  if (!value) return [];
  const letters = Array.from(value.toLowerCase()).filter((char) => /^\p{L}$/u.test(char));
  return [...new Set(letters)].slice(0, PLAN_KEYS_MAX);
}

export interface PlanStep extends DrillChoice {
  title: string;
  description: string;
}

const listKeys = (keys: readonly string[]) => {
  const shown = keys.map((key) => key.toUpperCase());
  return shown.length > 1
    ? `${shown.slice(0, -1).join(", ")} and ${shown.at(-1) ?? ""}`
    : (shown[0] ?? "");
};

/**
 * The drills, in order, that work on the weakness at hand. With keys (from a result, or the
 * weak keys of recent tests): a drill packed with those keys, then an accuracy pass on them.
 * Without: the profile's top recommendations.
 */
export function planSteps(
  keys: readonly string[],
  profile: PerformanceProfile | undefined,
): PlanStep[] {
  if (keys.length > 0) {
    const named = listKeys(keys);
    return [
      {
        mode: "weak-keys",
        keys,
        title: "Weak-key drill",
        description: `Words packed with ${named}, mixed with common words.`,
      },
      {
        mode: "accuracy",
        keys,
        title: "Accuracy pass",
        description: `Slower and steady: every key right, with extra ${named}.`,
      },
    ] satisfies PlanStep[];
  }
  const modes: PracticeMode[] = (profile?.recommendedModes ?? []).filter(
    (mode) => mode !== "daily",
  );
  const chosen: PracticeMode[] = modes.length > 0 ? modes.slice(0, 2) : ["accuracy", "speed"];
  return chosen.map((mode) => ({
    mode,
    title: PRACTICE_MODE_INFO[mode].title,
    description: PRACTICE_MODE_INFO[mode].description,
  }));
}

/**
 * The top of the practice page: what to work on and the steps to do it, in order, each
 * one click to start. Steps started on this visit are ticked off; the last step is always
 * a regular test, to see the drills pay off.
 */
export function FocusPlan({
  keys,
  fromResult,
  steps,
  progress,
  done,
  busy,
  pending,
  onStart,
  levelOf,
}: {
  keys: readonly string[];
  /** The keys came from a test result (`?keys=`), not from the profile. */
  fromResult: boolean;
  steps: PlanStep[];
  progress: PracticeProgress | undefined;
  /** Steps (by index) already practised on this visit. */
  done: ReadonlySet<number>;
  busy: boolean;
  /** The step being started. */
  pending: number | null;
  onStart: (index: number) => void;
  /** Levels where there is no server progress (visitors, from this device). */
  levelOf?: ((mode: PracticeMode) => number) | undefined;
}) {
  const next = steps.findIndex((_, index) => !done.has(index));
  const heading =
    keys.length > 0
      ? fromResult
        ? "Your weakest keys from the last test"
        : "Your weakest keys lately"
      : "Your practice plan";
  const intro =
    keys.length > 0
      ? "Two short drills built around these keys. Do them in order, then take a test to see the difference."
      : "Finish a typing test and choose “Practise these keys” on the result, or pick keys below. Meanwhile, start with these.";

  return (
    <section
      aria-labelledby="plan-heading"
      className="overflow-hidden rounded-(--radius-card) border border-border bg-surface"
    >
      <div className="flex flex-col gap-4 border-b border-border bg-accent-soft/40 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-wide text-accent uppercase">Focus</p>
          <h2 id="plan-heading" className="mt-0.5 text-lg font-semibold">
            {heading}
          </h2>
          <p className="mt-0.5 max-w-prose text-sm text-fg-muted">{intro}</p>
        </div>
        {keys.length > 0 && (
          <ul className="flex shrink-0 flex-wrap gap-2" aria-label="Keys in focus">
            {keys.map((key) => (
              <li key={key}>
                <kbd className="flex size-11 items-center justify-center rounded-lg border border-b-4 border-accent/40 bg-surface font-mono text-lg font-semibold text-accent uppercase shadow-sm">
                  {key}
                </kbd>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ol className="flex flex-col p-2 sm:p-3">
        {steps.map((step, index) => {
          const finished = done.has(index);
          const current = index === next;
          const level =
            progress?.modes.find((entry) => entry.mode === step.mode)?.nextLevel ??
            levelOf?.(step.mode) ??
            1;
          return (
            <StepRow
              key={`${step.mode}-${String(index)}`}
              number={index + 1}
              state={finished ? "done" : current ? "current" : "upcoming"}
              title={step.title}
              description={step.description}
              meta={`Level ${String(level)} · about 2 min`}
              first={index === 0}
              last={false}
              action={
                <Button
                  variant={current ? "primary" : "secondary"}
                  className="h-9 w-full text-sm sm:w-auto"
                  disabled={busy}
                  pending={pending === index}
                  onClick={() => {
                    onStart(index);
                  }}
                >
                  {finished ? "Again" : "Start"}
                </Button>
              }
            />
          );
        })}
        <StepRow
          number={steps.length + 1}
          state={next === -1 ? "current" : "upcoming"}
          title="Check your progress"
          description="A regular 30-second test. Your result shows whether these keys improved."
          meta={levelOf ? "Sign in to save it to your history" : "Saved to your history"}
          first={steps.length === 0}
          last
          action={
            <ButtonLink
              href="/"
              variant={next === -1 ? "primary" : "secondary"}
              className="h-9 w-full text-sm sm:w-auto"
            >
              Take a test
            </ButtonLink>
          }
        />
      </ol>
    </section>
  );
}

function StepRow({
  number,
  state,
  title,
  description,
  meta,
  first,
  last,
  action,
}: {
  number: number;
  state: "done" | "current" | "upcoming";
  title: string;
  description: string;
  meta: string;
  first: boolean;
  last: boolean;
  action: ReactNode;
}) {
  return (
    <li
      aria-current={state === "current" ? "step" : undefined}
      className={cx(
        "grid grid-cols-[2.25rem_1fr] gap-x-4 gap-y-3 rounded-xl px-3 py-3 sm:grid-cols-[2.25rem_1fr_auto]",
        state === "current" && "bg-surface-muted/60",
      )}
    >
      {/* The step's number on a line that runs from the step before to the step after. */}
      <div className="row-span-2 -my-3 flex flex-col items-center sm:row-span-1" aria-hidden="true">
        <span className={cx("h-3 w-px", !first && "bg-border")} />
        <span
          className={cx(
            "flex size-9 shrink-0 items-center justify-center rounded-full border text-sm font-semibold tabular-nums",
            state === "done" && "border-success/50 bg-surface text-success",
            state === "current" && "border-accent bg-accent text-accent-fg",
            state === "upcoming" && "border-border bg-surface text-fg-muted",
          )}
        >
          {state === "done" ? "✓" : number}
        </span>
        <span className={cx("w-px flex-1", !last && "bg-border")} />
      </div>
      <div className="min-w-0 pt-1">
        <p className="font-medium">
          {title}
          {state === "done" && <span className="sr-only"> (done)</span>}
        </p>
        <p className="text-sm text-fg-muted">{description}</p>
        <p className="mt-0.5 text-xs text-fg-subtle">{meta}</p>
      </div>
      <div className="sm:self-center">{action}</div>
    </li>
  );
}
