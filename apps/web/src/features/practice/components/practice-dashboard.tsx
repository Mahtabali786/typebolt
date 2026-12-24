"use client";

import {
  keysToPractise,
  planForKeys,
  PRACTICE_MODES,
  rateKeys,
  type KeyPlan,
  type KeyReport,
  type PracticeMode,
  type PracticeProgress,
  type PracticeSession,
} from "@typinglab/shared";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { ButtonLink } from "@/components/ui/button";
import { useProgression } from "@/features/achievements/api";
import { useKeyAnalytics, useOverview } from "@/features/analytics/api";
import { Icon } from "@/features/analytics/components/icons";
import { chartPoints, type ChartPoint } from "@/features/analytics/lib/points";
import { useAuth } from "@/features/auth/api";
import { useGuestStats } from "@/features/typing/lib/guest-history";
import { errorMessage } from "@/lib/api-client";
import { wasSignedIn } from "@/lib/session-hint";

import {
  useKeyReport,
  usePracticeProfile,
  usePracticeProgress,
  useStartPractice,
  type DrillChoice,
} from "../api";
import { benchmarkWpm, useBenchmark } from "../lib/benchmark-store";
import { guestDrill, guestKeyReport, guestLevel } from "../lib/guest-practice";
import { keysFromParam, PLAN_KEYS_MAX, planSteps, type PlanStep } from "../lib/plan";
import { CoachPlan } from "./coach-plan";
import { KeyPerformance } from "./key-performance";
import { KeyProgress } from "./key-progress";
import {
  KeyDrills,
  ModeBars,
  PracticePaths,
  SpeedPanel,
  StatSpark,
  StatTile,
  TrainingCard,
} from "./practice-panels";
import { PracticeRunner } from "./practice-runner";

/** A drill being played, and where it sits in the plan (null: started from elsewhere). */
interface Playing {
  session: PracticeSession;
  choice: DrillChoice;
  step: number | null;
}

/** A session under way keeps its drills, whatever the results of the first ones change. */
interface Session {
  keys: string[];
  plan: KeyPlan | null;
  steps: PlanStep[];
}

const EMPTY_REPORT: KeyReport = {
  language: "en",
  tests: 0,
  averageWpm: null,
  averageAccuracy: null,
  keys: [],
  recentDrills: [],
};

const isMode = (value: string | null): value is PracticeMode =>
  (PRACTICE_MODES as readonly (string | null)[]).includes(value);

/**
 * The practice page: today's training (the weakest keys from the result that sent you here,
 * from recent tests, or picked on the keyboard, and the drills for them in order), how every
 * key does against a typing speed, progress, all the drills, and the coach's plan.
 * Visitors get the drills too, made in the browser and not saved.
 */
export function PracticeDashboard() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isLoading: sessionLoading } = useAuth();
  // A browser that wasn't signed in last time gets the visitor's page straight away, without
  // waiting for the server to say so; the account's page replaces it if there is one.
  const authLoading = sessionLoading && wasSignedIn();
  const guest = !authLoading && !isAuthenticated;
  const signedIn = isAuthenticated;

  const profile = usePracticeProfile(signedIn);
  const progress = usePracticeProgress(signedIn);
  const keyStats = useKeyAnalytics({ range: "30d" }, { enabled: signedIn });
  const overview = useOverview({ range: "30d" }, { enabled: signedIn });
  const progression = useProgression();
  const start = useStartPractice();
  // Without an account: the tests kept in this browser.
  const kept = useGuestStats(guest);
  const ownReport = useKeyReport(signedIn);
  const keptReport = useMemo(() => (guest ? guestKeyReport(kept.runs) : undefined), [guest, kept]);
  const report = signedIn ? ownReport.data : keptReport;
  const reportLoading = authLoading || (signedIn && ownReport.isPending);
  const benchmarkChoice = useBenchmark();
  useEffect(() => {
    void useBenchmark.persist.rehydrate();
  }, []);
  const wpm = benchmarkWpm(benchmarkChoice, report);
  const { rated, unrated, benchmark } = useMemo(
    () => rateKeys(report ?? EMPTY_REPORT, wpm),
    [report, wpm],
  );
  const [coachOpen, setCoachOpen] = useState(false);

  const [playing, setPlaying] = useState<Playing | null>(null);
  const [done, setDone] = useState<ReadonlySet<number>>(new Set());
  const [pendingStep, setPendingStep] = useState<number | null>(null);
  const [session, setSession] = useState<Session | null>(null);

  const resultKeys = keysFromParam(params.get("keys"));
  const fromResult = resultKeys.length > 0;
  // Another choice of keys, or another speed to reach, starts the plan afresh.
  const planKey = `${resultKeys.join("")}:${String(wpm)}`;
  const [shownPlan, setShownPlan] = useState(planKey);
  if (shownPlan !== planKey) {
    setShownPlan(planKey);
    if (!playing) {
      setDone(new Set());
      setSession(null);
    }
  }
  const nextKeys = fromResult ? resultKeys : keysToPractise(rated);
  const nextPlan =
    nextKeys.length > 0 ? planForKeys(nextKeys, rated, report?.recentDrills ?? []) : null;
  const { keys, plan, steps } = session ?? {
    keys: nextKeys,
    plan: nextPlan,
    steps: planSteps(nextPlan, profile.data, report?.language),
  };

  const play = (choice: DrillChoice, step: number | null) => {
    const begin = (drill: PracticeSession) => {
      setPlaying({ session: drill, choice, step });
      if (step !== null) {
        setSession({ keys, plan, steps });
        setDone((previous) => new Set(previous).add(step));
      }
      window.scrollTo({ top: 0 });
    };
    // Visitors: built here, played unsaved.
    if (!signedIn) {
      begin(guestDrill(choice, report?.averageWpm ?? null));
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
    play({ mode, language: report?.language }, null);
  };
  /** A drill built around keys; about a minute, so it is easy to do another. */
  const drillKeys = (mode: PracticeMode, chosen: readonly string[]) => {
    play({ mode, keys: chosen, language: report?.language, minutes: 1 }, null);
  };
  const playStep = (index: number) => {
    const step = steps[index];
    if (step) play(step, index);
  };
  // Clicking a letter on the keyboard changes the keys in focus (kept in the address).
  const toggleKey = (key: string) => {
    const chosen = keys.includes(key)
      ? keys.filter((item) => item !== key)
      : [...keys, key].slice(0, PLAN_KEYS_MAX);
    const query = new URLSearchParams(params.toString());
    if (chosen.length > 0) query.set("keys", chosen.join(""));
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
    // Which kind of drill to start does depend on the answer: that waits for it.
    if (startParam === null || sessionLoading) return;
    // After this render: starting a drill updates the page.
    const timer = window.setTimeout(() => {
      if (started.current) return;
      started.current = true;
      if (isMode(drillParam)) play({ mode: drillParam }, null);
      else if (resultKeys.length > 0) drillKeys("weak-keys", resultKeys);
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
  }, [startParam, sessionLoading]);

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
  // An account's levels come with its progress; a visitor's are kept on this device.
  const levelOf = (mode: PracticeMode) =>
    signedIn
      ? (progress.data?.modes.find((entry) => entry.mode === mode)?.nextLevel ?? 1)
      : guestLevel(mode);
  const streak = progression.data?.streakDays ?? 0;
  const speed = signedIn ? overview.data : kept;
  const timeline = speed?.timeline ?? [];
  // Every recent test when there are only a day or two of them, so the lines show real runs.
  const points = speed
    ? chartPoints(speed, (date) =>
        new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
          day: "numeric",
          month: "short",
        }),
      ).points
    : [];
  return (
    <div className="pr-root flex flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <PracticeTitle />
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
            your levels and last tests stay on this device. Sign up and your tests move to your
            account.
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

      {pendingStart || reportLoading || (signedIn && profile.isPending) ? (
        <div className="h-52 animate-pulse rounded-2xl bg-surface-muted" aria-hidden="true" />
      ) : (
        <TrainingCard
          keys={keys}
          plan={plan}
          benchmarkWpm={wpm}
          steps={steps}
          done={done}
          busy={busy}
          pending={pendingStep}
          onStart={playStep}
          onToggleKey={toggleKey}
          onAgain={() => {
            setSession(null);
            setDone(new Set());
          }}
        />
      )}

      {signedIn && <StatsRow progress={progress.data} timeline={timeline} points={points} />}

      <KeyPerformance
        report={report}
        rated={rated}
        unrated={unrated}
        benchmark={benchmark}
        loading={reportLoading}
        error={signedIn && ownReport.isError ? errorMessage(ownReport.error) : null}
        busy={busy}
        onDrill={drillKeys}
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <KeyProgress rated={rated} benchmark={benchmark} loading={reportLoading} />
        <SpeedPanel
          timeline={timeline}
          points={points}
          loading={signedIn && overview.isPending}
          signedIn={signedIn}
        />
      </div>

      <KeyDrills
        keys={keys}
        progress={progress.data}
        levelOf={levelOf}
        busy={busy}
        pending={pendingStep === null ? pendingMode : null}
        onPractise={(mode) => {
          // The daily drill picks its own keys and is the same all day.
          if (mode === "daily") practise(mode);
          else drillKeys(mode, keys);
        }}
      />

      <PracticePaths
        progress={progress.data}
        levelOf={levelOf}
        busy={busy}
        pending={pendingStep === null ? pendingMode : null}
        onPractise={practise}
      />

      {signedIn ? (
        <CoachPlan
          progress={progress.data}
          tests={overview.data?.tests ?? []}
          pairs={keyStats.data?.weakBigrams ?? []}
          keys={keyStats.data?.keys ?? []}
          expanded={coachOpen}
          onToggle={() => {
            setCoachOpen((open) => !open);
          }}
          onPractise={practise}
          busy={busy}
        />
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

/** The page before its scripts run, in the server's HTML: the heading and the plan's place. */
export function PracticeLoading() {
  return (
    <div className="pr-root flex flex-col gap-5">
      <PracticeTitle />
      <div className="h-52 animate-pulse rounded-2xl bg-surface-muted" aria-hidden="true" />
    </div>
  );
}

function PracticeTitle() {
  return (
    <div>
      <h1 className="pr-title text-4xl sm:text-5xl">Practice</h1>
      <p className="mt-2 text-fg-muted">
        Sharpen your skills with focused drills and personalised practice.
      </p>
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
