"use client";

import { PRACTICE_MODE_INFO, type PracticeMode, type PracticeSession } from "@typinglab/shared";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api-client";

import { usePracticeProfile, usePracticeProgress, useStartPractice } from "../api";
import { CoachPanel } from "./coach-panel";
import { PracticeRunner } from "./practice-runner";
import { Findings, ModeGrid, ProgressSection } from "./practice-sections";

/** The practice page: the coach, detected weaknesses, every mode, and progress; or a drill. */
export function PracticeDashboard() {
  const profile = usePracticeProfile();
  const progress = usePracticeProgress();
  const start = useStartPractice();
  const [session, setSession] = useState<PracticeSession | null>(null);

  const practise = (mode: PracticeMode) => {
    start.mutate(mode, {
      onSuccess: (next) => {
        setSession(next);
        window.scrollTo({ top: 0 });
      },
    });
  };

  if (session) {
    return (
      <PracticeRunner
        key={session.attemptId}
        session={session}
        starting={start.isPending}
        onNext={() => {
          practise(session.drill.mode);
        }}
        onExit={() => {
          setSession(null);
        }}
      />
    );
  }

  const busy = start.isPending;
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Practice</h1>
          <p className="text-sm text-fg-muted">
            Drills built from your own results, at a level that adapts as you improve.
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Button
            pending={busy && start.variables === "daily"}
            disabled={busy}
            onClick={() => {
              practise("daily");
            }}
          >
            Start today&apos;s drill
          </Button>
          <span className="text-xs text-fg-muted">{PRACTICE_MODE_INFO.daily.description}</span>
        </div>
      </header>

      {start.isError && (
        <p className="text-sm text-error" role="alert">
          Couldn&apos;t start the drill: {errorMessage(start.error)}
        </p>
      )}

      <CoachPanel onPractise={practise} busy={busy} />

      {profile.isPending ? (
        <div
          className="h-40 animate-pulse rounded-(--radius-card) bg-surface-muted"
          aria-hidden="true"
        />
      ) : profile.isError ? (
        <p className="text-sm text-error">
          Couldn&apos;t load your results: {errorMessage(profile.error)}
        </p>
      ) : (
        <Findings profile={profile.data} onPractise={practise} busy={busy} />
      )}

      <ModeGrid profile={profile.data} progress={progress.data} onPractise={practise} busy={busy} />

      {progress.data && <ProgressSection progress={progress.data} />}
    </div>
  );
}
