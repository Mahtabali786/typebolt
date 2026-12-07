"use client";

import {
  ANALYTICS_RANGES,
  TEST_SETUP_MODES,
  type AnalyticsFilters,
  type TestSetupMode,
} from "@typinglab/shared";
import { useState } from "react";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";

import {
  ErrorsSection,
  KeysSection,
  OverviewSection,
  RecordsSection,
  TypingDnaCard,
} from "./sections";

const RANGE_LABEL = {
  "7d": "7 days",
  "30d": "30 days",
  "90d": "90 days",
  all: "All time",
} as const;
const MODE_LABEL: Record<TestSetupMode, string> = {
  time: "Time tests",
  words: "Word tests",
  paragraph: "Paragraphs",
  code: "Code",
  custom: "Custom text",
};

/** The analytics page. Filters (period and test mode) apply to every section below them. */
export function AnalyticsDashboard() {
  const [filters, setFilters] = useState<AnalyticsFilters>({ range: "30d" });

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">Analytics</h1>
        <p className="text-sm text-fg-muted">
          How you&apos;re improving, which keys cost you, and the mistakes you repeat.
        </p>
      </header>

      <TypingDnaCard />

      <div className="sticky top-0 z-10 -mx-2 flex flex-wrap items-center gap-3 bg-bg/90 px-2 py-3 backdrop-blur">
        <SegmentedControl
          label="Time period"
          options={ANALYTICS_RANGES.map((range) => ({ value: range, label: RANGE_LABEL[range] }))}
          value={filters.range}
          onChange={(range) => {
            setFilters((current) => ({ ...current, range }));
          }}
        />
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
        <span className="text-xs text-fg-muted">Filters apply to everything below.</span>
      </div>

      <OverviewSection filters={filters} />
      <KeysSection filters={filters} />
      <ErrorsSection filters={filters} />
      <RecordsSection filters={filters} />
    </div>
  );
}
