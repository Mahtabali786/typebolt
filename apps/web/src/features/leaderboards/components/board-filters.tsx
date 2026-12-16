"use client";

import type { ReactNode } from "react";

import { Select } from "@/components/ui/select";
import { Icon } from "@/features/analytics/components/icons";

import {
  LANGUAGE_OPTIONS,
  lengthOptions,
  PERIOD_OPTIONS,
  RACE_TYPE_OPTIONS,
  withMode,
  type BoardFilters,
} from "../lib/filters";

interface BoardFiltersProps {
  filters: BoardFilters;
  signedIn: boolean;
  /** The period is the tab's own (daily, weekly, monthly champions). */
  lockPeriod?: boolean;
  onChange: (filters: BoardFilters) => void;
}

function Pills({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      // Never wider than the screen: on a phone the pills scroll inside their own rounded box.
      className="lb-card flex max-w-full [scrollbar-width:none] items-center gap-1 overflow-x-auto rounded-full p-1"
    >
      {children}
    </div>
  );
}

/** The filters a board offers: players, period, test mode and length, language, race type. */
export function BoardFilterBar({ filters, signedIn, lockPeriod, onChange }: BoardFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <Pills label="Players">
        {(
          [
            { value: "global", label: "Global", icon: "globe" },
            { value: "friends", label: "Friends", icon: "users" },
          ] as const
        ).map((option) => (
          <button
            key={option.value}
            type="button"
            className="lb-pill disabled:opacity-50"
            aria-pressed={filters.scope === option.value}
            disabled={option.value === "friends" && !signedIn}
            title={
              option.value === "friends" && !signedIn
                ? "Sign in to compare with friends"
                : undefined
            }
            onClick={() => {
              onChange({ ...filters, scope: option.value });
            }}
          >
            <Icon name={option.icon} className="size-4" />
            {option.label}
          </button>
        ))}
      </Pills>
      {filters.board !== "rating" && !lockPeriod && (
        <Pills label="Period">
          {PERIOD_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className="lb-pill"
              aria-pressed={filters.period === option.value}
              onClick={() => {
                onChange({ ...filters, period: option.value });
              }}
            >
              {option.label}
            </button>
          ))}
        </Pills>
      )}
      {filters.board === "speed" && (
        <>
          <Select
            aria-label="Test length"
            value={String(filters.length)}
            options={lengthOptions(filters.mode)}
            onChange={(length) => {
              onChange({ ...filters, length: Number(length) });
            }}
          />
          <Select
            aria-label="Test mode"
            value={filters.mode}
            options={[
              { value: "time", label: "Time" },
              { value: "words", label: "Words" },
            ]}
            onChange={(mode) => {
              onChange(withMode(filters, mode));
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
