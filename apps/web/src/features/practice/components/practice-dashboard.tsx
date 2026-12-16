"use client";

import {
  PRACTICE_MODES,
  type PracticeMode,
  type PracticeProgress,
  type PracticeSession,
} from "@typinglab/shared";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { ButtonLink } from "@/components/ui/button";
import { useProgression } from "@/features/achievements/api";
import { useKeyAnalytics, useOverview } from "@/features/analytics/api";
import { Icon } from "@/features/analytics/components/icons";
import { chartPoints, type ChartPoint } from "@/features/analytics/lib/points";
import { useAuth } from "@/features/auth/api";
import { errorMessage } from "@/lib/api-client";

import {
  usePracticeProfile,
  usePracticeProgress,
  useStartPractice,
  type DrillChoice,
} from "../api";
import { guestDrill, guestLevel } from "../lib/guest-practice";
import { keysFromParam, PLAN_KEYS_MAX, planSteps } from "../lib/plan";
import { weakestLetters } from "../lib/weak-keys";
import { CoachPanel } from "./coach-panel";
import {
  KeysPanel,
  ModeBars,
  PracticePaths,
  SpeedPanel,
  StatSpark,
  StatTile,
  TrainingCard,
  TrainingPlan,
} from "./practice-panels";
import { PracticeRunner } from "./practice-runner";

/** A drill being played, and where it sits in the plan (null: started from elsewhere). */
interface Playing {
  session: PracticeSession;
  choice: DrillChoice;
  step: number | null;
}

const isMode = (value: string | null): value is PracticeMode =>
  (PRACTICE_MODES as readonly (string | null)[]).includes(value);

/**
 * The practice page: today's training (the weakest keys from the result that sent you here,
 * from recent tests, or picked on the keyboard, and the drills for them in order), your
 * numbers, the keys to work on and your speed, every practice path, and the coach's plan.
 * Visitors get the drills too, made in the browser and not saved.
 */
export function PracticeDashboard() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const guest = !authLoading && !isAuthenticated;
  const signedIn = isAuthenticated;

  const profile = usePracticeProfile(signedIn);
  const progress = usePracticeProgress(signedIn);
  const keyStats = useKeyAnalytics({ range: "30d" }, { enabled: signedIn });
  const overview = useOverview({ range: "30d" }, { enabled: signedIn });
  const progression = useProgression();
  const start = useStartPractice();
  const [coachOpen, setCoachOpen] = useState(false);

  const [playing, setPlaying] = useState<Playing | null>(null);
  const [done, setDone] = useState<ReadonlySet<number>>(new Set());
  const [pendingStep, setPendingStep] = useState<number | null>(null);

  const resultKeys = keysFromParam(params.get("keys"));
  const fromResult = resultKeys.length > 0;
  const keys = fromResult
    ? resultKeys
    : keysFromParam((profile.data?.weakKeys ?? []).join("")).slice(0, 4);
  const steps = planSteps(keys, profile.data);
  // A new set of keys (another result's "Practise these keys") starts the plan afresh.
  const planKey = keys.join("");
  const [shownPlan, setShownPlan] = useState(planKey);
  if (shownPlan !== planKey) {
    setShownPlan(planKey);
    setDone(new Set());
    setPlaying(null);
  }

  const play = (choice: DrillChoice, step: number | null) => {
    const begin = (session: PracticeSession) => {
      setPlaying({ session, choice, step });
      if (step !== null) setDone((previous) => new Set(previous).add(step));
      window.scrollTo({ top: 0 });
    };
    // Visitors: built here, played unsaved.
    if (!signedIn) {
      begin(guestDrill(choice));
      return;
    }
    setPendingStep(step);
    start.mutate(choice, {
      onSuccess: begin,
      onSettled: () => {
        setPendingStep(null);
      },
    });
  };
  const practise = (mode: PracticeMode) => {
    play({ mode }, null);
  };
  const playStep = (index: number) => {
    const step = steps[index];
    if (step) play({ mode: step.mode, keys: step.keys }, index);
  };
  const drillKeys = (letters: string[]) => {
    play({ mode: "weak-keys", keys: letters }, null);
  };
  // Clicking a letter on the keyboard changes the keys in focus (kept in the address).
  const toggleKey = (key: string) => {
    const nextKeys = keys.includes(key)
      ? keys.filter((item) => item !== key)
      : [...keys, key].slice(0, PLAN_KEYS_MAX);
    const query = new URLSearchParams(params.toString());
    if (nextKeys.length > 0) query.set("keys", nextKeys.join(""));
    else query.delete("keys");
    const text = query.toString();
    router.replace(text ? `${pathname}?${text}` : pathname, { scroll: false });
  };

  // A key clicked on a result (`?keys=f&start=1`, `?drill=numbers&start=1`): its drill
  // starts at once, once the session is known. `start` then leaves the address, so coming
  // back to the page shows the plan instead of starting again.
  const started = useRef(false);
  const startParam = params.get("start");
  const drillParam = params.get("drill");
  useEffect(() => {
    if (startParam === null || authLoading) return;
    // After this render: starting a drill updates the page.
    const timer = window.setTimeout(() => {
      if (started.current) return;
      started.current = true;
      if (isMode(drillParam)) play({ mode: drillParam }, null);
      else if (resultKeys.length > 0) play({ mode: "weak-keys", keys: resultKeys }, 0);
      const rest = new URLSearchParams(params.toString());
      rest.delete("start");
      rest.delete("drill");
      const query = rest.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    }, 0);
    return () => {
      clearTimeout(timer);
    };
    // Runs once per visit with `start`; `play` and the rest are read as they are then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startParam, authLoading]);

  if (playing) {
    // Within the plan, "next" moves on to the next step; after the last, back to the plan.
    const following = playing.step === null ? null : playing.step + 1;
    const nextStep = following === null ? undefined : steps[following];
    const atPlanEnd = following !== null && nextStep === undefined;
    return (
      <PracticeRunner
        key={playing.session.attemptId}
        session={playing.session}
        starting={start.isPending}
        guest={!signedIn}
        nextLabel={
          start.isPending
            ? "Preparing…"
            : nextStep
              ? `Next: ${nextStep.title}`
              : atPlanEnd
                ? "Back to your plan"
                : "Next drill"
        }
        onNext={() => {
          if (nextStep && following !== null) playStep(following);
          else if (atPlanEnd) setPlaying(null);
          else play(playing.choice, null);
        }}
        onExit={() => {
          setPlaying(null);
        }}
      />
    );
  }

  const busy = start.isPending;
  const pendingMode = busy ? start.variables.mode : null;
  // Until the linked drill starts (and `start` leaves the address), the plan waits.
  const pendingStart = startParam !== null;
  const streak = progression.data?.streakDays ?? 0;
  const letters = weakestLetters(keyStats.data?.keys ?? [], 5);
  const timeline = overview.data?.timeline ?? [];
  // Every recent test when there are only a day or two of them, so the lines show real runs.
  const points = overview.data
    ? chartPoints(overview.data, (date) =>
        new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
          day: "numeric",
          month: "short",
        }),
      ).points
    : [];
  return (
    <div className="pr-root flex flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="pr-title text-4xl sm:text-5xl">Practice</h1>
          <p className="mt-2 text-fg-muted">
            Sharpen your skills with focused drills and personalised practice.
          </p>
        </div>
        {signedIn && streak > 0 && (
          <Link href="/achievements" className="pr-streak">
            <Icon name="flame" className="size-5" filled />
            {streak} day streak
            <Icon name="chevron" className="size-4" />
          </Link>
        )}
      </header>

      {guest && (
        <div className="pr-card flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
          <p className="text-fg-muted">
            <span className="font-medium text-fg">Practising as a guest.</span> Every drill works;
            your levels stay on this device and nothing is saved to an account.
          </p>
          <ButtonLink
            href={`/signup?next=${encodeURIComponent(pathname)}`}
            variant="secondary"
            className="h-8 text-xs"
          >
            Sign up to save progress
          </ButtonLink>
        </div>
      )}

      {start.isError && (
        <p className="text-sm text-error" role="alert">
          Couldn&apos;t start the drill: {errorMessage(start.error)}
        </p>
      )}

      {authLoading || pendingStart || (signedIn && profile.isPending && !fromResult) ? (
        <div className="h-52 animate-pulse rounded-2xl bg-surface-muted" aria-hidden="true" />
      ) : (
        <TrainingCard
          keys={keys}
          steps={steps}
          done={done}
          busy={busy}
          pending={pendingStep}
          onStart={playStep}
          onToggleKey={toggleKey}
        />
      )}

      {signedIn && <StatsRow progress={progress.data} timeline={timeline} points={points} />}

      <div className="grid gap-5 lg:grid-cols-2">
        <KeysPanel
          keys={letters}
          loading={signedIn && keyStats.isPending}
          signedIn={signedIn}
          busy={busy}
          onDrill={drillKeys}
        />
        <SpeedPanel
          timeline={timeline}
          points={points}
          loading={signedIn && overview.isPending}
          signedIn={signedIn}
        />
      </div>

      <PracticePaths
        progress={progress.data}
        levelOf={(mode: PracticeMode) =>
          progress.data?.modes.find((entry) => entry.mode === mode)?.nextLevel ?? guestLevel(mode)
        }
        busy={busy}
        pending={pendingStep === null ? pendingMode : null}
        onPractise={practise}
      />

      {signedIn ? (
        <TrainingPlan
          progress={progress.data}
          expanded={coachOpen}
          onToggle={() => {
            setCoachOpen((open) => !open);
          }}
        >
          <CoachPanel onPractise={practise} busy={busy} />
        </TrainingPlan>
      ) : (
        guest && (
          <section className="pr-card flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="flex items-center gap-4">
              <span className="pr-coach" aria-hidden="true">
                <Icon name="trophy" className="size-8" />
              </span>
              <div>
                <h2 className="pr-title text-xl">Your training plan</h2>
                <p className="text-sm text-fg-muted">
                  Sign up for a coach that plans your week, plus your weak keys, speed charts and
                  progress over time.
                </p>
              </div>
            </div>
            <ButtonLink href={`/signup?next=${encodeURIComponent(pathname)}`}>
              Create a free account
            </ButtonLink>
          </section>
        )
      )}
    </div>
  );
}

/** The headline numbers: drills done, how many passed, recent speed and accuracy. */
function StatsRow({
  progress,
  timeline,
  points,
}: {
  progress: PracticeProgress | undefined;
  timeline: readonly { averageWpm: number; averageAccuracy: number }[];
  points: readonly ChartPoint[];
}) {
  if (!progress) {
    return (
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4" aria-hidden="true">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="h-24 animate-pulse rounded-2xl bg-surface-muted" />
        ))}
      </div>
    );
  }
  const recent = points.slice(-16);
  const wpm = timeline.at(-1)?.averageWpm ?? progress.comparison?.after.averageWpm ?? null;
  const accuracy =
    timeline.at(-1)?.averageAccuracy ?? progress.comparison?.after.averageAccuracy ?? null;
  const passRate = progress.sessions > 0 ? progress.passed / progress.sessions : null;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatTile icon="checklist" value={String(progress.sessions)} label="Drills completed">
        <ModeBars progress={progress} />
      </StatTile>
      <StatTile
        icon="trophy"
        value={passRate === null ? "–" : `${String(Math.round(passRate * 100))}%`}
        label="Pass rate"
      >
        <span className="pr-bar pr-bar-thin w-full">
          <span style={{ width: `${String((passRate ?? 0) * 100)}%` }} />
        </span>
      </StatTile>
      <StatTile icon="gauge" value={wpm === null ? "–" : String(Math.round(wpm))} label="WPM">
        <StatSpark values={recent.map((point) => point.wpm)} />
      </StatTile>
      <StatTile
        icon="target"
        value={accuracy === null ? "–" : `${accuracy.toFixed(1)}%`}
        label="Accuracy"
      >
        <StatSpark values={recent.map((point) => point.accuracy)} />
      </StatTile>
    </div>
  );
}
