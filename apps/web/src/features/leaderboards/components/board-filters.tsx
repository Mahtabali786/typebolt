"use client";

import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";

import {
  LANGUAGE_OPTIONS,
  lengthOptions,
  PERIOD_OPTIONS,
  RACE_TYPE_OPTIONS,
  SCOPE_OPTIONS,
  withMode,
  type BoardFilters,
} from "../lib/filters";

interface BoardFiltersProps {
  filters: BoardFilters;
  signedIn: boolean;
  onChange: (filters: BoardFilters) => void;
}

/** The filters a board offers: scope, period, test mode and length, language, race type. */
export function BoardFilterBar({ filters, signedIn, onChange }: BoardFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {signedIn && (
        <SegmentedControl
          label="Players"
          options={SCOPE_OPTIONS}
          value={filters.scope}
          onChange={(scope) => {
            onChange({ ...filters, scope });
          }}
        />
      )}
      {filters.board !== "rating" && (
        <SegmentedControl
          label="Period"
          options={PERIOD_OPTIONS}
          value={filters.period}
          onChange={(period) => {
            onChange({ ...filters, period });
          }}
        />
      )}
      {filters.board === "speed" && (
        <>
          <SegmentedControl
            label="Test mode"
            options={[
              { value: "time", label: "Time" },
              { value: "words", label: "Words" },
            ]}
            value={filters.mode}
            onChange={(mode) => {
              onChange(withMode(filters, mode));
            }}
          />
          <Select
            aria-label="Test length"
            value={String(filters.length)}
            options={lengthOptions(filters.mode)}
            onChange={(length) => {
              onChange({ ...filters, length: Number(length) });
            }}
          />
        </>
      )}
      {filters.board === "races" && (
        <Select
          aria-label="Competition type"
          value={filters.type}
          options={RACE_TYPE_OPTIONS}
          onChange={(type) => {
            onChange({ ...filters, type });
          }}
        />
      )}
      {filters.board !== "rating" && (
        <Select
          aria-label="Language"
          value={filters.language}
          options={LANGUAGE_OPTIONS}
          onChange={(language) => {
            onChange({ ...filters, language });
          }}
        />
      )}
    </div>
  );
}
