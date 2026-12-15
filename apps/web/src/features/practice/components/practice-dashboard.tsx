"use client";

import {
  PRACTICE_MODES,
  type PracticeMode,
  type PracticeProgress,
  type PracticeSession,
} from "@typinglab/shared";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import { useKeyAnalytics, useOverview } from "@/features/analytics/api";
import { useAuth } from "@/features/auth/api";
import { errorMessage } from "@/lib/api-client";

import {
  usePracticeProfile,
  usePracticeProgress,
  useStartPractice,
  type DrillChoice,
} from "../api";
import { guestDrill, guestLevel } from "../lib/guest-practice";
import { CoachPanel } from "./coach-panel";
import { FocusPlan, keysFromParam, planSteps } from "./focus-plan";
import { KeyPicker } from "./key-picker";
import {
  BeforeAfterChart,
  ChartCard,
  KeyMissChart,
  SpeedTrendChart,
  StatTile,
  weakestLetters,
} from "./practice-charts";
import { PracticeRunner } from "./practice-runner";
import { Findings, ModeGrid } from "./practice-sections";

/** A drill being played, and where it sits in the plan (null: started from elsewhere). */
interface Playing {
  session: PracticeSession;
  choice: DrillChoice;
  step: number | null;
}

const isMode = (value: string | null): value is PracticeMode =>
  (PRACTICE_MODES as readonly (string | null)[]).includes(value);

/**
 * The practice page, top to bottom in the order to use it: the focus plan (the weakest keys
 * from the result that sent you here, or from recent tests, and the drills for them in
 * order), a picker for any keys, your numbers and charts, every drill, what your results
 * show, and the coach. Visitors get the drills too, made in the browser and not saved.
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
  const start = useStartPractice();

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
  // Until the linked drill starts (and `start` leaves the address), the plan waits.
  const pendingStart = startParam !== null;
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Practice</h1>
          <p className="mt-1 text-sm text-fg-muted">
            Short drills that target your weakest keys, at a level that adapts as you improve.
          </p>
        </div>
        <Button
          variant="secondary"
          pending={busy && start.variables.mode === "daily"}
          disabled={busy}
          onClick={() => {
            practise("daily");
          }}
        >
          Today&apos;s drill
        </Button>
      </header>

      {guest && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-(--radius-card) border border-border bg-surface-muted/50 px-4 py-3 text-sm">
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
        <div
          className="h-72 animate-pulse rounded-(--radius-card) bg-surface-muted"
          aria-hidden="true"
        />
      ) : (
        <FocusPlan
          keys={keys}
          fromResult={fromResult}
          steps={steps}
          progress={progress.data}
          done={done}
          busy={busy}
          pending={pendingStep}
          onStart={playStep}
          levelOf={signedIn ? undefined : guestLevel}
        />
      )}

      <KeyPicker onDrill={drillKeys} busy={busy} />

      {signedIn && (
        <>
          <StatsRow progress={progress.data} />
          <div className="grid gap-4 lg:grid-cols-2">
            <ChartCard
              title="Keys you miss most"
              subtitle="Letters over the last 30 days · click one to drill it"
              action={
                keyStats.data && weakestLetters(keyStats.data.keys).length > 1 ? (
                  <Button
                    variant="secondary"
                    className="h-8 shrink-0 text-xs"
                    disabled={busy}
                    onClick={() => {
                      drillKeys(weakestLetters(keyStats.data.keys, 3).map((key) => key.key));
                    }}
                  >
                    Drill top 3
                  </Button>
                ) : undefined
              }
            >
              {keyStats.isPending ? (
                <div
                  className="h-56 animate-pulse rounded-lg bg-surface-muted"
                  aria-hidden="true"
                />
              ) : (
                <KeyMissChart
                  keys={weakestLetters(keyStats.data?.keys ?? [])}
                  onDrill={drillKeys}
                  busy={busy}
                />
              )}
            </ChartCard>
            <ChartCard title="Your speed" subtitle="Average wpm per day · last 30 days">
              {overview.isPending ? (
                <div
                  className="h-56 animate-pulse rounded-lg bg-surface-muted"
                  aria-hidden="true"
                />
              ) : (
                <SpeedTrendChart
                  points={overview.data?.timeline ?? []}
                  perWeek={overview.data?.wpmPerWeek}
                />
              )}
            </ChartCard>
          </div>
        </>
      )}

      <ModeGrid
        profile={profile.data}
        progress={progress.data}
        levelOf={signedIn ? undefined : guestLevel}
        onPractise={practise}
        busy={busy}
      />

      {signedIn && (
        <>
          {profile.isError ? (
            <p className="text-sm text-error">
              Couldn&apos;t load your results: {errorMessage(profile.error)}
            </p>
          ) : (
            profile.data && <Findings profile={profile.data} onPractise={practise} busy={busy} />
          )}
          {progress.data?.comparison && progress.data.comparison.keys.length > 0 && (
            <ChartCard
              title="Drilled keys: before and after"
              subtitle={`Accuracy in regular tests before your first drill (${new Date(progress.data.comparison.since).toLocaleDateString()}) and since`}
            >
              <BeforeAfterChart keys={progress.data.comparison.keys} />
            </ChartCard>
          )}
          <CoachPanel onPractise={practise} busy={busy} />
        </>
      )}

      {guest && (
        <section className="flex flex-col items-start gap-3 rounded-(--radius-card) border border-dashed border-border p-6">
          <h2 className="text-base font-semibold">See your progress add up</h2>
          <ul className="grid gap-1.5 text-sm text-fg-muted sm:grid-cols-2">
            <li>✓ Your weakest keys found from every test</li>
            <li>✓ Speed and accuracy charts over time</li>
            <li>✓ Before-and-after results for drilled keys</li>
            <li>✓ A coach that plans your practice</li>
          </ul>
          <ButtonLink href={`/signup?next=${encodeURIComponent(pathname)}`}>
            Create a free account
          </ButtonLink>
        </section>
      )}
    </div>
  );
}

/** The headline numbers: drills done, how many passed, and speed and accuracy since. */
function StatsRow({ progress }: { progress: PracticeProgress | undefined }) {
  if (!progress) {
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-hidden="true">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className="h-24 animate-pulse rounded-(--radius-card) bg-surface-muted"
          />
        ))}
      </div>
    );
  }
  const { comparison } = progress;
  const wpm = {
    before: comparison?.before.averageWpm ?? null,
    after: comparison?.after.averageWpm ?? null,
  };
  const accuracy = {
    before: comparison?.before.averageAccuracy ?? null,
    after: comparison?.after.averageAccuracy ?? null,
  };
  const change = (
    { before, after }: { before: number | null; after: number | null },
    unit: string,
  ) => {
    if (after === null || before === null) return undefined;
    const delta = after - before;
    return {
      text: `${delta > 0 ? "+" : ""}${delta.toFixed(1)}${unit}`,
      good: Math.abs(delta) < 0.05 ? null : delta > 0,
    };
  };
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatTile label="Drills · 90 days" value={String(progress.sessions)} />
      <StatTile
        label="Pass rate"
        value={
          progress.sessions > 0
            ? `${String(Math.round((progress.passed / progress.sessions) * 100))}%`
            : "–"
        }
        meter={progress.sessions > 0 ? progress.passed / progress.sessions : 0}
      />
      <StatTile
        label="Speed since practice"
        value={wpm.after === null ? "–" : `${String(Math.round(wpm.after))} wpm`}
        delta={change(wpm, "")}
      />
      <StatTile
        label="Accuracy since practice"
        value={accuracy.after === null ? "–" : `${accuracy.after.toFixed(1)}%`}
        delta={change(accuracy, "%")}
      />
    </div>
  );
}
