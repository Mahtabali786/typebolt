"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useTypingPreferences } from "@/features/typing/hooks/use-typing-preferences";
import { LAYOUT_ROWS } from "@/features/typing/lib/keyboard-layouts";
import { cx } from "@/lib/cx";

import { PLAN_KEYS_MAX } from "./focus-plan";

/**
 * "Drill any keys": the letter rows of the player's keyboard; pick up to six letters and
 * start a drill packed with them.
 */
export function KeyPicker({ onDrill, busy }: { onDrill: (keys: string[]) => void; busy: boolean }) {
  const { preferences } = useTypingPreferences();
  const rows = LAYOUT_ROWS[preferences.keyboardLayout].base
    .slice(1)
    .map((row) => Array.from(row).filter((char) => /^\p{L}$/u.test(char)));
  const [picked, setPicked] = useState<string[]>([]);
  const full = picked.length >= PLAN_KEYS_MAX;

  const toggle = (key: string) => {
    setPicked((current) =>
      current.includes(key)
        ? current.filter((item) => item !== key)
        : current.length >= PLAN_KEYS_MAX
          ? current
          : [...current, key],
    );
  };

  return (
    <section
      aria-labelledby="picker-heading"
      className="flex flex-col gap-4 rounded-(--radius-card) border border-border bg-surface p-5 lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="lg:max-w-56">
        <h2 id="picker-heading" className="text-base font-semibold">
          Drill any keys
        </h2>
        <p className="text-xs text-fg-muted">
          Pick up to {PLAN_KEYS_MAX} letters for a drill packed with them.
        </p>
      </div>
      <div
        role="group"
        aria-label="Letters to drill"
        className="flex flex-col items-center gap-1 [--k:1.6rem] min-[400px]:[--k:1.85rem] sm:gap-1.5 sm:[--k:2.25rem]"
      >
        {rows.map((row, index) => (
          <div
            key={row.join("")}
            className="flex gap-1 sm:gap-1.5"
            // The keyboard's stagger: each row a little further right.
            style={{ paddingInlineStart: `calc(var(--k) * ${String(index * 0.35)})` }}
          >
            {row.map((key) => {
              const on = picked.includes(key);
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={on}
                  disabled={!on && full}
                  onClick={() => {
                    toggle(key);
                  }}
                  className={cx(
                    "flex size-(--k) items-center justify-center rounded-md border font-mono text-sm font-semibold uppercase transition",
                    on
                      ? "border-accent bg-accent text-accent-fg"
                      : "border-border bg-surface-muted/50 text-fg-muted hover:border-accent hover:text-fg disabled:opacity-40",
                  )}
                >
                  {key}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 lg:flex-col lg:items-end">
        <Button
          disabled={picked.length === 0 || busy}
          onClick={() => {
            onDrill(picked);
          }}
        >
          {picked.length === 0
            ? "Pick letters"
            : `Drill ${picked.map((key) => key.toUpperCase()).join(" ")}`}
        </Button>
        {picked.length > 0 && (
          <Button
            variant="ghost"
            className="h-8 text-xs"
            onClick={() => {
              setPicked([]);
            }}
          >
            Clear
          </Button>
        )}
      </div>
    </section>
  );
}
