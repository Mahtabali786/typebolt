"use client";

import {
  LANGUAGE_CODES,
  LANGUAGES,
  RACE_LIMITS,
  type CreateRoomRequest,
  type LanguageCode,
  type RaceMode,
  type RaceSettings,
  type RoomStartMode,
} from "@typinglab/shared";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { cx } from "@/lib/cx";

import { RACE_MODE_OPTIONS } from "../lib/race";

const WORD_OPTIONS = ["30", "50", "75", "100"].map((value) => ({
  value,
  label: `${value} words`,
}));
const TIME_OPTIONS = [
  { value: "60", label: "1 min" },
  { value: "120", label: "2 min" },
  { value: "180", label: "3 min" },
  { value: "300", label: "5 min" },
];
const TEXT_OPTIONS: readonly { value: RaceSettings["text"]; label: string }[] = [
  { value: "words", label: "Common words" },
  { value: "passage", label: "Prose passage" },
];

interface CreateRoomDialogProps {
  language: LanguageCode;
  /** Open public rooms per language, shown next to each language. */
  openRooms: Record<string, number>;
  /** The host's name, for the "Listed as Room of …" line. */
  hostName: string;
  pending: boolean;
  onClose: () => void;
  onCreate: (request: CreateRoomRequest) => void;
}

/** The Create room dialog: language, room size, who can join, and (optionally) the text. */
export function CreateRoomDialog({
  language: initialLanguage,
  openRooms,
  hostName,
  pending,
  onClose,
  onCreate,
}: CreateRoomDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [language, setLanguage] = useState<LanguageCode>(initialLanguage);
  const [size, setSize] = useState(10);
  const [visibility, setVisibility] = useState<"PUBLIC" | "PRIVATE">("PUBLIC");
  const [text, setText] = useState<RaceSettings["text"]>("words");
  const [wordCount, setWordCount] = useState("75");
  const [timeLimit, setTimeLimit] = useState("180");
  const [startMode, setStartMode] = useState<RoomStartMode>("host");
  const [mode, setMode] = useState<RaceMode>("standard");

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => {
      element.close();
    };
  }, []);

  const languageName = LANGUAGES[language].name;
  const textLabel =
    text === "passage"
      ? "A prose passage from the library."
      : `${wordCount} random common words in ${languageName}.`;

  return (
    <dialog
      ref={dialog}
      aria-labelledby="create-room-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // A click on the backdrop (the dialog element itself) closes it.
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-(--radius-card) border border-border bg-surface p-0 text-fg shadow-xl backdrop:bg-black/45"
    >
      <form
        className="flex flex-col gap-4 p-5"
        onSubmit={(event) => {
          event.preventDefault();
          onCreate({
            visibility,
            startMode,
            maxPlayers: size,
            settings: {
              language,
              text,
              wordCount: Number(wordCount),
              timeLimitSeconds: Number(timeLimit),
              mode,
            },
          });
        }}
      >
        <div className="flex items-center justify-between">
          <h2 id="create-room-title" className="text-lg font-semibold">
            Create room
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
            options={LANGUAGE_CODES.map((code) => {
              const open = openRooms[code] ?? 0;
              return {
                value: code,
                label:
                  open > 0
                    ? `${LANGUAGES[code].name} · ${String(open)} open`
                    : LANGUAGES[code].name,
              };
            })}
            onChange={setLanguage}
          />
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-fg-muted">
          Room size
          <span className="flex items-center gap-4">
            <input
              type="range"
              min={RACE_LIMITS.minPlayers}
              max={RACE_LIMITS.maxPlayers}
              value={size}
              onChange={(event) => {
                setSize(Number(event.target.value));
              }}
              className="flex-1 accent-(--tl-accent)"
            />
            <span className="w-6 text-end text-base font-semibold text-fg tabular-nums">
              {size}
            </span>
          </span>
        </label>

        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-xs font-medium text-fg-muted">Who can join</legend>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { value: "PUBLIC", title: "Public", hint: "Listed in the lobby" },
                { value: "PRIVATE", title: "Link only", hint: "Friends with the link" },
              ] as const
            ).map((option) => (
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
                  name="visibility"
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
          <legend className="mb-1 text-xs font-medium text-fg-muted">Who starts the race</legend>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { value: "host", title: "I do", hint: "Or by itself when full" },
                { value: "auto", title: "Automatic", hint: "When a 2nd player joins" },
              ] as const
            ).map((option) => (
              <label
                key={option.value}
                className={cx(
                  "flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-sm",
                  startMode === option.value
                    ? "border-accent bg-accent-soft"
                    : "border-border hover:bg-surface-muted",
                )}
              >
                <input
                  type="radio"
                  name="start-mode"
                  value={option.value}
                  checked={startMode === option.value}
                  onChange={() => {
                    setStartMode(option.value);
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

        <p className="rounded-lg bg-accent-soft px-3 py-2 text-xs text-fg">
          {visibility === "PUBLIC"
            ? `Listed as Room of ${hostName} · ${languageName}, up to ${String(size)} players.`
            : `Only people with the link can join · ${languageName}, up to ${String(size)} players.`}
        </p>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">Rules</span>
          <div role="radiogroup" aria-label="Race rules" className="grid grid-cols-2 gap-2">
            {RACE_MODE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={mode === option.value}
                onClick={() => {
                  setMode(option.value);
                }}
                className={cx(
                  "flex flex-col items-start gap-0.5 rounded-lg px-2.5 py-2 text-start text-xs",
                  mode === option.value
                    ? "bg-accent-soft ring-2 ring-accent"
                    : "ring-1 ring-border hover:bg-surface-muted",
                )}
              >
                <span className="font-semibold">{option.label}</span>
                <span className="text-fg-muted">{option.hint}</span>
              </button>
            ))}
          </div>
        </div>

        <details className="text-xs text-fg-muted">
          <summary className="cursor-pointer select-none">Text and time limit</summary>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <Select value={text} options={TEXT_OPTIONS} onChange={setText} aria-label="Text" />
            <Select
              value={wordCount}
              options={WORD_OPTIONS}
              disabled={text === "passage"}
              onChange={setWordCount}
              aria-label="Length"
            />
            <Select
              value={timeLimit}
              options={TIME_OPTIONS}
              onChange={setTimeLimit}
              aria-label="Time limit"
            />
          </div>
        </details>

        <p className="text-xs text-fg-muted">
          {textLabel}{" "}
          {startMode === "host"
            ? "You can start the race as soon as 2 players are in; it starts by itself when the room is full."
            : "The countdown starts as soon as a 2nd player joins; others can still join during it."}
        </p>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" pending={pending}>
            Create room
          </Button>
        </div>
      </form>
    </dialog>
  );
}
