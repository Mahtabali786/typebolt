"use client";

import {
  CONTEST_DURATIONS_HOURS,
  CONTEST_NAME_MAX,
  LANGUAGE_CODES,
  LANGUAGES,
  PUBLIC_CONTEST_HOURS,
  type ContestDurationHours,
  type ContestVisibility,
  type CreateContestRequest,
  type LanguageCode,
} from "@typinglab/shared";
import { useEffect, useRef, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { cx } from "@/lib/cx";

import { durationLabel } from "../lib/format";

interface CreateContestDialogProps {
  language: LanguageCode;
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onCreate: (request: CreateContestRequest) => void;
}

const VISIBILITY_OPTIONS = [
  { value: "PUBLIC", title: "Public", hint: "Listed on this page" },
  { value: "PRIVATE", title: "Private", hint: "Only people with the link" },
] as const;

/** New competition: language, who can find it, how long it runs and an optional name. */
export function CreateContestDialog({
  language: initialLanguage,
  pending,
  error,
  onClose,
  onCreate,
}: CreateContestDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [language, setLanguage] = useState<LanguageCode>(initialLanguage);
  const [visibility, setVisibility] = useState<ContestVisibility>("PUBLIC");
  const [hours, setHours] = useState<ContestDurationHours>(PUBLIC_CONTEST_HOURS);
  const [name, setName] = useState("");

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => {
      element.close();
    };
  }, []);

  // Public competitions always run for a day; longer runs are for private ones.
  const duration = visibility === "PUBLIC" ? PUBLIC_CONTEST_HOURS : hours;
  const languageName = LANGUAGES[language].name;

  return (
    <dialog
      ref={dialog}
      aria-labelledby="create-contest-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-auto w-[min(27rem,calc(100vw-2rem))] rounded-(--radius-card) border border-border bg-surface p-0 text-fg shadow-xl backdrop:bg-black/45"
    >
      <form
        className="flex flex-col gap-4 p-5"
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = name.trim();
          onCreate({
            language,
            visibility,
            durationHours: duration,
            ...(trimmed && { name: trimmed }),
          });
        }}
      >
        <div className="flex items-center justify-between">
          <h2 id="create-contest-title" className="text-lg font-semibold">
            New competition
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="rounded-md p-1 text-fg-muted hover:bg-surface-muted hover:text-fg"
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5">
              <path d="M5 5l10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.8" />
            </svg>
          </button>
        </div>

        <label className="flex flex-col gap-1 text-xs font-medium text-fg-muted">
          Language
          <Select
            value={language}
            options={LANGUAGE_CODES.map((code) => ({ value: code, label: LANGUAGES[code].name }))}
            onChange={setLanguage}
          />
        </label>

        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-xs font-medium text-fg-muted">Who can take part</legend>
          <div className="grid grid-cols-2 gap-2">
            {VISIBILITY_OPTIONS.map((option) => (
              <label
                key={option.value}
                className={cx(
                  "flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-sm",
                  visibility === option.value
                    ? "border-accent bg-accent-soft"
                    : "border-border hover:bg-surface-muted",
                )}
              >
                <input
                  type="radio"
                  name="contest-visibility"
                  value={option.value}
                  checked={visibility === option.value}
                  onChange={() => {
                    setVisibility(option.value);
                  }}
                  className="mt-1 accent-(--tl-accent)"
                />
                <span className="flex flex-col">
                  <span className="font-medium">{option.title}</span>
                  <span className="text-xs text-fg-muted">{option.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-xs font-medium text-fg-muted">Runs for</legend>
          <div className="grid grid-cols-3 gap-2">
            {CONTEST_DURATIONS_HOURS.map((option) => {
              const locked = visibility === "PUBLIC" && option !== PUBLIC_CONTEST_HOURS;
              return (
                <label
                  key={option}
                  className={cx(
                    "flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm",
                    duration === option
                      ? "border-accent bg-accent-soft font-medium"
                      : "border-border",
                    locked
                      ? "cursor-not-allowed opacity-50"
                      : "cursor-pointer hover:bg-surface-muted",
                  )}
                >
                  <input
                    type="radio"
                    name="contest-duration"
                    value={option}
                    checked={duration === option}
                    disabled={locked}
                    onChange={() => {
                      setHours(option);
                    }}
                    className="sr-only"
                  />
                  {durationLabel(option)}
                </label>
              );
            })}
          </div>
          {visibility === "PUBLIC" && (
            <p className="text-xs text-fg-subtle">
              Public competitions run for a day. Private ones can run for 3 or 7 days.
            </p>
          )}
        </fieldset>

        <label className="flex flex-col gap-1 text-xs font-medium text-fg-muted">
          <span>
            Name <span className="font-normal text-fg-subtle">(optional)</span>
          </span>
          <input
            value={name}
            maxLength={CONTEST_NAME_MAX}
            placeholder={`e.g. Class 7B · ${languageName}`}
            onChange={(event) => {
              setName(event.target.value);
            }}
            className="h-9 rounded-lg border border-border bg-surface px-2.5 text-sm text-fg"
          />
        </label>

        <p className="rounded-lg bg-accent-soft px-3 py-2 text-xs text-fg">
          A one-minute test of the most common {languageName} words, the same text for everyone.
          Players can try as often as they like for {durationLabel(duration)}; only their best
          result counts, and the fastest typist wins.
        </p>

        {error && <Alert tone="error">{error}</Alert>}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" pending={pending}>
            Create competition
          </Button>
        </div>
      </form>
    </dialog>
  );
}
