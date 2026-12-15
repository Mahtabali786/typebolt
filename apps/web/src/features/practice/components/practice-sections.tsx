"use client";

import {
  PRACTICE_LEVELS,
  PRACTICE_MODE_INFO,
  PRACTICE_MODES,
  type FindingSeverity,
  type PerformanceProfile,
  type PracticeMode,
  type PracticeProgress,
} from "@typinglab/shared";

import { cx } from "@/lib/cx";

const SEVERITY: Record<FindingSeverity, { label: string; tone: string }> = {
  high: { label: "High", tone: "bg-error/10 text-error" },
  medium: { label: "Medium", tone: "bg-warning/10 text-warning" },
  low: { label: "Low", tone: "bg-surface-muted text-fg-muted" },
};

/** What the results show: each weakness, its priority, and the drill for it. */
export function Findings({
  profile,
  onPractise,
  busy,
}: {
  profile: PerformanceProfile;
  onPractise: (mode: PracticeMode) => void;
  busy: boolean;
}) {
  return (
    <section
      aria-labelledby="findings-heading"
      className="flex flex-col gap-3 rounded-(--radius-card) border border-border bg-surface p-5"
    >
      <header>
        <h2 id="findings-heading" className="text-base font-semibold">
          What your results show
        </h2>
        <p className="text-xs text-fg-muted">
          From your last {profile.tests} verified tests and 30 days of keystrokes.
        </p>
      </header>
      {profile.findings.length === 0 ? (
        <p className="text-sm text-fg-muted">
          {profile.tests === 0
            ? "No results yet. Take a few typing tests and your weaknesses will show up here."
            : "Nothing stands out: your typing is well balanced."}
        </p>
      ) : (
        <ul className="-mx-2 flex flex-col">
          {profile.findings.map((finding) => (
            <li key={finding.kind}>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  onPractise(finding.mode);
                }}
                aria-label={`${finding.title}. Practise: ${PRACTICE_MODE_INFO[finding.mode].title}`}
                className="group flex w-full items-start gap-3 rounded-lg p-2 text-start transition hover:bg-surface-muted disabled:opacity-60"
              >
                <span
                  className={cx(
                    "mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium",
                    SEVERITY[finding.severity].tone,
                  )}
                >
                  {SEVERITY[finding.severity].label}
                </span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-medium">{finding.title}</span>
                  <span className="block text-fg-muted">{finding.detail}</span>
                </span>
                <span className="shrink-0 self-center text-xs font-medium text-accent opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
                  Practise →
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The level as five steps, the reached ones filled. */
function LevelMeter({ level }: { level: number }) {
  return (
    <span
      className="flex items-center gap-2"
      aria-label={`Level ${String(level)} of ${String(PRACTICE_LEVELS.max)}`}
    >
      <span className="flex gap-0.5" aria-hidden="true">
        {Array.from({ length: PRACTICE_LEVELS.max }, (_, index) => (
          <span
            key={index}
            className={cx(
              "h-1.5 w-4 rounded-full",
              index < level ? "bg-accent" : "bg-surface-muted",
            )}
          />
        ))}
      </span>
      <span className="text-xs text-fg-muted tabular-nums">Lv {level}</span>
    </span>
  );
}

/** Every drill: one card each, with its level, its record and whether it's recommended. */
export function ModeGrid({
  profile,
  progress,
  levelOf,
  onPractise,
  busy,
}: {
  profile: PerformanceProfile | undefined;
  progress: PracticeProgress | undefined;
  /** The level for a mode where there is no server progress (visitors, from this device). */
  levelOf?: ((mode: PracticeMode) => number) | undefined;
  onPractise: (mode: PracticeMode) => void;
  busy: boolean;
}) {
  const recommended = new Set(profile?.recommendedModes ?? []);
  const modes = PRACTICE_MODES.filter((mode) => mode !== "daily");
  return (
    <section aria-labelledby="modes-heading" className="flex flex-col gap-4">
      <header>
        <h2 id="modes-heading" className="text-base font-semibold">
          All drills
        </h2>
        <p className="text-xs text-fg-muted">
          Each one adapts: pass two in a row to level up, miss two and it eases off.
        </p>
      </header>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {modes.map((mode) => {
          const stats = progress?.modes.find((entry) => entry.mode === mode);
          const level = stats?.nextLevel ?? levelOf?.(mode) ?? 1;
          return (
            <li key={mode}>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  onPractise(mode);
                }}
                className="group flex h-full w-full flex-col gap-3 rounded-(--radius-card) border border-border bg-surface p-4 text-start transition hover:-translate-y-0.5 hover:border-accent hover:shadow-sm disabled:translate-y-0 disabled:opacity-60"
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="font-medium">{PRACTICE_MODE_INFO[mode].title}</span>
                  {recommended.has(mode) && (
                    <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
                      For you
                    </span>
                  )}
                </span>
                <span className="text-xs text-fg-muted">
                  {PRACTICE_MODE_INFO[mode].description}
                </span>
                <span className="mt-auto flex items-center justify-between gap-2 pt-1">
                  <LevelMeter level={level} />
                  <span className="text-xs text-fg-muted tabular-nums">
                    {stats
                      ? `${String(stats.passed)}/${String(stats.sessions)} passed`
                      : "Not tried"}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
