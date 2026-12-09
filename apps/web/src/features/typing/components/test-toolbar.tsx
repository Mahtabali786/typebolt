"use client";

import {
  CHALLENGES,
  CODE_LANGUAGES,
  CUSTOM_DURATION_LIMITS_SECONDS,
  CUSTOM_TEXT_MAX,
  DIFFICULTY_LEVELS,
  LANGUAGES,
  MODE_RULES,
  PARAGRAPH_LENGTHS,
  TEST_SETUP_MODES,
  TIME_OPTIONS_SECONDS,
  unavailableReason,
  WORD_COUNT_LIMITS,
  WORD_COUNT_OPTIONS,
  WORD_SETS,
  type Challenge,
  type TestSetup,
  type WordSet,
} from "@typinglab/shared";
import { memo, useState, type ReactNode } from "react";

import { Select } from "@/components/ui/select";
import { cx } from "@/lib/cx";

const MODE_LABEL: Record<TestSetup["mode"], string> = {
  time: "Time",
  words: "Words",
  paragraph: "Paragraph",
  code: "Code",
  custom: "Custom",
};
const WORD_SET_LABEL: Record<WordSet, string> = {
  common: "Random words",
  long: "Long words",
  alternating: "Alternating hands",
  numpad: "Numeric keypad",
};
const CHALLENGE_LABEL: Record<Challenge, string> = {
  standard: "Standard",
  "no-backspace": "No backspace",
  blind: "Blind",
  memory: "Memory",
  reverse: "Reverse",
};
const CODE_LABEL = { typescript: "TypeScript", python: "Python", go: "Go" } as const;

const formatSeconds = (seconds: number) =>
  seconds < 60 ? String(seconds) : `${String(seconds / 60)}m`;

/** A segmented group of toggle buttons; disabled options explain why on hover/focus. */
function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex flex-wrap items-center gap-0.5 rounded-full bg-surface p-1 shadow-sm ring-1 ring-border/60"
    >
      {children}
    </div>
  );
}

function Option({
  selected,
  disabledReason,
  onClick,
  children,
}: {
  selected: boolean;
  disabledReason?: string | null;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={Boolean(disabledReason)}
      title={disabledReason ?? undefined}
      onClick={onClick}
      className={cx(
        "rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap",
        // A small springy pop when chosen (pure CSS: it runs even before GSAP loads).
        "transition-[background-color,color,transform] duration-300 ease-[cubic-bezier(.34,1.56,.64,1)] motion-reduce:transition-none",
        selected
          ? "scale-105 bg-accent text-accent-fg"
          : "text-fg-muted hover:bg-surface-muted hover:text-fg",
        "disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-fg-muted",
      )}
    >
      {children}
    </button>
  );
}

function CustomNumber({
  label,
  value,
  min,
  max,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const parsed = Number(draft);
  const valid = Number.isInteger(parsed) && parsed >= min && parsed <= max;
  return (
    <label className="inline-flex items-center gap-1.5 text-xs text-fg-muted">
      {label}
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={draft}
        aria-invalid={!valid}
        onChange={(event) => {
          setDraft(event.target.value);
        }}
        onBlur={() => {
          if (valid) onCommit(parsed);
          else setDraft(String(value));
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
        className={cx(
          "h-7 w-20 rounded-md border bg-surface px-2 text-fg tabular-nums",
          valid ? "border-border" : "border-error",
        )}
      />
    </label>
  );
}

export interface TestToolbarProps {
  setup: TestSetup;
  onChange: (patch: Partial<TestSetup>) => void;
}

/**
 * Test configuration. Every choice maps to a field of the shared TestSetup; combinations
 * the rules do not allow are disabled with the reason (see `unavailableReason`).
 */
export const TestToolbar = memo(function TestToolbar({ setup, onChange }: TestToolbarProps) {
  const [customLength, setCustomLength] = useState(false);
  const generated = setup.mode === "time" || setup.mode === "words";
  const isPresetTime = (TIME_OPTIONS_SECONDS as readonly number[]).includes(setup.seconds);
  const isPresetCount = (WORD_COUNT_OPTIONS as readonly number[]).includes(setup.wordCount);

  return (
    <div className="flex flex-col items-center gap-2.5">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Group label="Mode">
          {TEST_SETUP_MODES.map((mode) => (
            <Option
              key={mode}
              selected={setup.mode === mode}
              onClick={() => {
                onChange({ mode });
              }}
            >
              {MODE_LABEL[mode]}
            </Option>
          ))}
        </Group>

        {setup.mode === "time" && (
          <Group label="Duration">
            {TIME_OPTIONS_SECONDS.map((seconds) => (
              <Option
                key={seconds}
                selected={!customLength && setup.seconds === seconds}
                onClick={() => {
                  setCustomLength(false);
                  onChange({ seconds });
                }}
              >
                {formatSeconds(seconds)}
              </Option>
            ))}
            <Option
              selected={customLength || !isPresetTime}
              onClick={() => {
                setCustomLength(true);
              }}
            >
              Custom
            </Option>
          </Group>
        )}
        {setup.mode === "words" && (
          <Group label="Word count">
            {WORD_COUNT_OPTIONS.map((wordCount) => (
              <Option
                key={wordCount}
                selected={!customLength && setup.wordCount === wordCount}
                onClick={() => {
                  setCustomLength(false);
                  onChange({ wordCount });
                }}
              >
                {wordCount}
              </Option>
            ))}
            <Option
              selected={customLength || !isPresetCount}
              onClick={() => {
                setCustomLength(true);
              }}
            >
              Custom
            </Option>
          </Group>
        )}
        {setup.mode === "paragraph" && (
          <Group label="Text length">
            {PARAGRAPH_LENGTHS.map((paragraphLength) => (
              <Option
                key={paragraphLength}
                selected={setup.paragraphLength === paragraphLength}
                onClick={() => {
                  onChange({ paragraphLength });
                }}
              >
                {paragraphLength[0]?.toUpperCase()}
                {paragraphLength.slice(1)}
              </Option>
            ))}
          </Group>
        )}
        {setup.mode === "code" && (
          <Group label="Programming language">
            {CODE_LANGUAGES.map((codeLanguage) => (
              <Option
                key={codeLanguage}
                selected={setup.codeLanguage === codeLanguage}
                onClick={() => {
                  onChange({ codeLanguage });
                }}
              >
                {CODE_LABEL[codeLanguage]}
              </Option>
            ))}
          </Group>
        )}

        {generated && (
          <Group label="Modifiers">
            {(["punctuation", "numbers", "capitalization"] as const).map((flag) => (
              <Option
                key={flag}
                selected={setup[flag]}
                disabledReason={unavailableReason(setup, flag)}
                onClick={() => {
                  onChange({ [flag]: !setup[flag] });
                }}
              >
                {flag === "capitalization"
                  ? "Capitals"
                  : `${flag.charAt(0).toUpperCase()}${flag.slice(1)}`}
              </Option>
            ))}
          </Group>
        )}
      </div>

      {(customLength ||
        (setup.mode === "time" && !isPresetTime) ||
        (setup.mode === "words" && !isPresetCount)) &&
        generated && (
          <div className="flex items-center gap-2">
            {setup.mode === "time" ? (
              <CustomNumber
                key="seconds"
                label="Seconds"
                value={setup.seconds}
                min={CUSTOM_DURATION_LIMITS_SECONDS.min}
                max={CUSTOM_DURATION_LIMITS_SECONDS.max}
                onCommit={(seconds) => {
                  onChange({ seconds });
                }}
              />
            ) : (
              <CustomNumber
                key="words"
                label="Words"
                value={setup.wordCount}
                min={WORD_COUNT_LIMITS.min}
                max={WORD_COUNT_LIMITS.max}
                onCommit={(wordCount) => {
                  onChange({ wordCount });
                }}
              />
            )}
            <span className="text-xs text-fg-subtle">
              {setup.mode === "time"
                ? `${String(CUSTOM_DURATION_LIMITS_SECONDS.min)}–${String(CUSTOM_DURATION_LIMITS_SECONDS.max)} s`
                : `${String(WORD_COUNT_LIMITS.min)}–${String(WORD_COUNT_LIMITS.max)} words`}
            </span>
          </div>
        )}

      <div className="flex flex-wrap items-center justify-center gap-2">
        {generated && (
          <>
            <Select
              aria-label="Word set"
              value={setup.wordSet}
              options={WORD_SETS.filter((set) => !unavailableReason(setup, set)).map((set) => ({
                value: set,
                label: WORD_SET_LABEL[set],
              }))}
              onChange={(wordSet) => {
                onChange({ wordSet });
              }}
              className="h-8 rounded-full text-xs"
            />
            {setup.wordSet === "common" && setup.language === "en" && (
              <Group label="Difficulty">
                {DIFFICULTY_LEVELS.map((difficulty) => (
                  <Option
                    key={difficulty}
                    selected={setup.difficulty === difficulty}
                    onClick={() => {
                      onChange({ difficulty });
                    }}
                  >
                    {difficulty[0]?.toUpperCase()}
                    {difficulty.slice(1)}
                  </Option>
                ))}
              </Group>
            )}
          </>
        )}
        <Select
          aria-label="Challenge"
          value={setup.challenge}
          options={CHALLENGES.filter((challenge) => !unavailableReason(setup, challenge)).map(
            (challenge) => ({
              value: challenge,
              label: CHALLENGE_LABEL[challenge],
            }),
          )}
          onChange={(challenge) => {
            onChange({ challenge });
          }}
          className="h-8 rounded-full text-xs"
        />
        {setup.mode !== "code" && setup.mode !== "custom" && setup.wordSet !== "numpad" && (
          <Select
            aria-label="Language"
            value={setup.language}
            options={Object.values(LANGUAGES).map((language) => ({
              value: language.code,
              label:
                language.nativeName === language.name
                  ? language.name
                  : `${language.name} · ${language.nativeName}`,
            }))}
            onChange={(language) => {
              onChange({ language });
            }}
            className="h-8 rounded-full text-xs"
          />
        )}
      </div>

      {setup.mode === "custom" && (
        <label className="flex w-full max-w-2xl flex-col gap-1 text-xs text-fg-muted">
          Your text
          <textarea
            dir="auto"
            rows={3}
            maxLength={CUSTOM_TEXT_MAX}
            value={setup.customText}
            placeholder="Paste or type any text, in any language…"
            onChange={(event) => {
              onChange({ customText: event.target.value });
            }}
            className="rounded-lg border border-border bg-surface px-3 py-2 text-sm text-fg"
          />
        </label>
      )}

      <p className="max-w-2xl text-center text-xs text-fg-muted">
        {MODE_RULES[setup.mode]}
        {generated && setup.wordSet !== "common" && <> {MODE_RULES[setup.wordSet]}</>}
        {setup.challenge !== "standard" && <> {MODE_RULES[setup.challenge]}</>}
      </p>
    </div>
  );
});
