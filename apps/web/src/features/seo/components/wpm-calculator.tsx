"use client";

import { useState } from "react";

import { Select } from "@/components/ui/select";

import { typingRate } from "../lib/typing-rate";

const FIELD =
  "h-11 w-full rounded-lg border border-border bg-surface px-3 text-base tabular-nums focus:border-accent focus:outline-none";
const whole = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });

/** Typing speed from a count and a time. Opens with the example worked through on the page. */
export function WpmCalculator() {
  const [amount, setAmount] = useState("1200");
  const [unit, setUnit] = useState<"characters" | "words">("characters");
  const [minutes, setMinutes] = useState("4");
  const [seconds, setSeconds] = useState("0");
  const rate = typingRate(
    amount === "" ? Number.NaN : Number(amount),
    unit,
    Number(minutes),
    Number(seconds),
  );

  const numberField = (label: string, value: string, set: (value: string) => void) => (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-fg-muted">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        value={value}
        onChange={(event) => {
          set(event.target.value);
        }}
        className={FIELD}
      />
    </label>
  );

  return (
    <section aria-label="Calculator" className="rounded-2xl border border-border p-5 sm:p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        {numberField("Amount typed", amount, setAmount)}
        <div className="flex flex-col gap-1 text-sm">
          <span className="text-fg-muted" aria-hidden="true">
            Counted in
          </span>
          <Select
            aria-label="Counted in"
            value={unit}
            options={[
              { value: "characters" as const, label: "Characters (with spaces)" },
              { value: "words" as const, label: "Words" },
            ]}
            onChange={setUnit}
            className="h-11"
          />
        </div>
        {numberField("Minutes", minutes, setMinutes)}
        {numberField("Seconds", seconds, setSeconds)}
      </div>
      <output className="mt-5 block border-t border-border pt-4" aria-live="polite">
        {rate ? (
          <span className="flex flex-wrap items-baseline gap-x-8 gap-y-2">
            <span>
              <span className="text-4xl font-bold tracking-tight tabular-nums">
                {oneDecimal.format(rate.wpm)}
              </span>{" "}
              <span className="text-fg-muted">wpm</span>
            </span>
            <span className="text-sm text-fg-muted tabular-nums">
              {whole.format(rate.cpm)} characters a minute (CPM)
            </span>
            <span className="text-sm text-fg-muted tabular-nums">
              {whole.format(rate.kph)} keystrokes an hour (KPH)
            </span>
          </span>
        ) : (
          <span className="text-sm text-fg-muted">
            Enter how much you typed and how long it took.
          </span>
        )}
      </output>
    </section>
  );
}
