"use client";

import {
  ANALYTICS_RANGES,
  TEST_SETUP_MODES,
  type AnalyticsFilters,
  type TestSetupMode,
} from "@typinglab/shared";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { Select } from "@/components/ui/select";
import { useAuth } from "@/features/auth/api";
import { cx } from "@/lib/cx";
import { useAppearanceStore } from "@/stores/appearance-store";
import { usePreferencesStore } from "@/stores/preferences-store";

import { useErrorAnalytics, useKeyAnalytics, useOverview, useTypingDna } from "../api";
import { Icon, type IconName } from "./icons";
import {
  AccuracyChart,
  BestsCard,
  CharactersCard,
  ConsistencyCard,
  DnaCard,
  Failed,
  HistoryCard,
  KeyboardCard,
  KeyImpactCard,
  KpiCards,
  Loading,
  MistypedKeysCard,
  PatternsCard,
  SlowKeysCard,
  SlowPairsCard,
  SpeedChart,
  SwapsCard,
  WeakPairsCard,
  WeakWordsCard,
} from "./panels";

const RANGE_LABEL = {
  "7d": "7 Days",
  "30d": "30 Days",
  "90d": "90 Days",
  all: "All Time",
} as const;
const MODE_LABEL: Record<TestSetupMode, string> = {
  time: "Time tests",
  words: "Word tests",
  paragraph: "Paragraphs",
  code: "Code",
  custom: "Custom text",
};

/** Account pages beside the analytics, with a share card and the light/dark switch. */
function Sidebar() {
  const { user } = useAuth();
  const theme = usePreferencesStore((state) => state.theme);
  const setTheme = usePreferencesStore((state) => state.setTheme);
  // A named theme decides light or dark itself; the switch only applies to the default one.
  const themed = useAppearanceStore(
    (state) => state.testTheme.theme !== "app" || state.appearance.theme !== "default",
  );
  const [copied, setCopied] = useState(false);
  const links: { href: string; label: string; icon: IconName; current?: boolean }[] = [
    { href: "/analytics", label: "Analytics", icon: "chart", current: true },
    { href: user ? `/u/${user.username}` : "/settings/profile", label: "Profile", icon: "user" },
    { href: "/settings", label: "Settings", icon: "settings" },
    { href: "/achievements", label: "Achievements", icon: "trophy" },
    { href: "/practice", label: "Practice weak keys", icon: "target" },
  ];
  const share = async () => {
    if (!user) return;
    const url = `${window.location.origin}/u/${user.username}`;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: "My typing progress on TypeBolt", url });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      }
    } catch {
      // Cancelled or blocked: nothing to do.
    }
  };
  return (
    <aside className="hidden flex-col gap-6 lg:flex">
      <nav aria-label="Account" className="flex flex-col gap-1">
        {links.map((link) => (
          <Link
            key={link.label}
            href={link.href}
            aria-current={link.current ? "page" : undefined}
            className="an-nav flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-fg-muted hover:bg-surface-muted hover:text-fg"
          >
            <Icon name={link.icon} className="size-5" />
            {link.label}
          </Link>
        ))}
      </nav>
      <div className="an-card flex flex-col items-center gap-2 p-4 text-center">
        <span className="grid size-14 place-items-center rounded-2xl bg-(--an-soft) text-(--an)">
          <Icon name="share" className="size-7" />
        </span>
        <p className="text-sm font-bold">Share your progress</p>
        <p className="text-xs text-fg-muted">Show friends your speed, ranks and rewards.</p>
        <button
          type="button"
          onClick={() => {
            void share();
          }}
          className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-(--an) px-3 py-1.5 text-xs font-semibold text-accent-fg hover:opacity-90"
        >
          {copied ? "Link copied" : "Share now"}
          <Icon name="arrow" className="size-3.5" />
        </button>
      </div>
      {themed ? (
        <Link href="/settings" className="mt-auto text-xs text-fg-muted hover:text-fg">
          Your theme is set in Settings → Appearance.
        </Link>
      ) : (
        <div
          role="group"
          aria-label="Theme"
          className="mt-auto flex w-fit gap-1 rounded-full border border-border bg-surface p-1"
        >
          {(
            [
              { value: "light", icon: "sun", label: "Light theme" },
              { value: "dark", icon: "moon", label: "Dark theme" },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              aria-label={option.label}
              aria-pressed={theme === option.value}
              onClick={() => {
                setTheme(option.value);
              }}
              className={cx(
                "grid size-9 place-items-center rounded-full",
                theme === option.value
                  ? "bg-(--an-soft) text-(--an)"
                  : "text-fg-muted hover:text-fg",
              )}
            >
              <Icon name={option.icon} className="size-4" />
            </button>
          ))}
        </div>
      )}
    </aside>
  );
}

/** Renders a section once its data is in, a placeholder before, the error if it failed. */
function Ready<T>({
  query,
  height = "h-40",
  children,
}: {
  query: { data: T | undefined; error: unknown; isPending: boolean };
  height?: string;
  children: (data: T) => ReactNode;
}) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.error) return <Failed error={query.error} />;
  return <Loading className={height} />;
}

/**
 * The analytics page: the typing DNA, then everything for the chosen period and mode — the
 * headline numbers, speed and accuracy over time, consistency, characters, the keyboard,
 * weak spots and mistakes — and the all-time records and recent tests.
 */
export function AnalyticsDashboard() {
  const [filters, setFilters] = useState<AnalyticsFilters>({ range: "7d" });
  const overview = useOverview(filters);
  const keys = useKeyAnalytics(filters);
  const errors = useErrorAnalytics(filters);
  const dna = useTypingDna();

  return (
    <div className="an-root grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <Sidebar />
      <div className="flex min-w-0 flex-col gap-4">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
            <p className="text-sm text-fg-muted">
              Track your progress, analyse your performance and improve faster.
            </p>
          </div>
        </header>

        <Ready query={dna} height="h-36">
          {(data) => <DnaCard dna={data} overview={overview.data} />}
        </Ready>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Time period" className="flex flex-wrap gap-1">
            {ANALYTICS_RANGES.map((range) => (
              <button
                key={range}
                type="button"
                aria-pressed={filters.range === range}
                onClick={() => {
                  setFilters((current) => ({ ...current, range }));
                }}
                className="an-tab rounded-full px-4 py-1.5 text-xs font-semibold text-fg-muted hover:text-fg"
              >
                {RANGE_LABEL[range]}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold">
            Mode:
            <Select
              aria-label="Test mode"
              value={filters.mode ?? "all"}
              options={[
                { value: "all", label: "All modes" },
                ...TEST_SETUP_MODES.map((mode) => ({ value: mode, label: MODE_LABEL[mode] })),
              ]}
              onChange={(value) => {
                setFilters((current) =>
                  value === "all" ? { range: current.range } : { ...current, mode: value },
                );
              }}
            />
          </label>
        </div>

        <Ready query={overview} height="h-20">
          {(data) => <KpiCards overview={data} />}
        </Ready>

        <div className="grid gap-4 lg:grid-cols-2">
          <Ready query={overview} height="h-52">
            {(data) => <SpeedChart overview={data} />}
          </Ready>
          <Ready query={overview} height="h-52">
            {(data) => <AccuracyChart overview={data} />}
          </Ready>
          <Ready query={overview}>{(data) => <ConsistencyCard overview={data} />}</Ready>
          <Ready query={overview}>{(data) => <CharactersCard overview={data} />}</Ready>
        </div>

        {/* The keyboard gets a row of its own, so its keys are big enough to read. */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="min-w-0 md:col-span-2">
            <Ready query={keys} height="h-56">
              {(data) => <KeyboardCard keys={data} />}
            </Ready>
          </div>
          <Ready query={keys}>{(data) => <MistypedKeysCard keys={data} />}</Ready>
          <Ready query={keys}>{(data) => <SlowKeysCard keys={data} />}</Ready>
          {keys.data?.impact && (
            <div className="min-w-0 md:col-span-2">
              <KeyImpactCard impact={keys.data.impact} />
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <Ready query={keys}>{(data) => <WeakPairsCard keys={data} />}</Ready>
          <Ready query={keys}>{(data) => <SlowPairsCard keys={data} />}</Ready>
          <Ready query={errors}>{(data) => <PatternsCard errors={data} />}</Ready>
          <Ready query={errors}>{(data) => <SwapsCard errors={data} />}</Ready>
          <Ready query={errors}>{(data) => <WeakWordsCard errors={data} />}</Ready>
        </div>

        <div className="grid gap-4 xl:grid-cols-2 xl:items-start">
          <Ready query={dna}>{(data) => <BestsCard dna={data} />}</Ready>
          <HistoryCard mode={filters.mode} />
        </div>
      </div>
    </div>
  );
}
