"use client";

import { LANGUAGE_CODES, LANGUAGES, type LanguageCode } from "@typinglab/shared";
import { useEffect, useRef, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";

import { useRaceGhosts } from "../api";

interface GhostDialogProps {
  language: LanguageCode;
  onLanguage: (language: LanguageCode) => void;
  /** A player already chosen (from their profile). */
  initialUsername: string;
  pending: boolean;
  /** Why the last try didn't start, such as a player with nothing to replay. */
  error: string | null;
  onClose: () => void;
  /** Without a username: your own best run (and the week's fastest). */
  onRace: (username?: string) => void;
}

const ROW =
  "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-start text-sm ring-1 ring-border hover:bg-surface-muted hover:ring-accent disabled:pointer-events-none disabled:opacity-60";

/** Race a ghost: your own best run, a friend's, one of the fastest typists', or anyone's by name. */
export function GhostDialog({
  language,
  onLanguage,
  initialUsername,
  pending,
  error,
  onClose,
  onRace,
}: GhostDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [username, setUsername] = useState(initialUsername);
  const ghosts = useRaceGhosts(language);
  const name = username.trim().replace(/^@/, "").toLowerCase();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => {
      element.close();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="ghost-title"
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
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-center justify-between">
          <h2 id="ghost-title" className="text-lg font-semibold">
            Race a ghost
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
        <p className="-mt-2 text-sm text-fg-muted">
          A ghost is a past run, replayed beside you as you type. The player doesn&apos;t need to be
          online.
        </p>
        {error && <Alert tone="error">{error}</Alert>}

        <label className="flex flex-col gap-1 text-xs font-medium text-fg-muted">
          Language
          <Select
            value={language}
            options={LANGUAGE_CODES.map((code) => ({ value: code, label: LANGUAGES[code].name }))}
            onChange={onLanguage}
          />
        </label>

        <form
          className="flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (name) onRace(name);
          }}
        >
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-medium text-fg-muted">
            Player&apos;s username
            <input
              value={username}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              onChange={(event) => {
                setUsername(event.target.value);
              }}
              className="h-10 w-full rounded-lg border border-border bg-bg px-3 text-sm text-fg"
            />
          </label>
          <Button type="submit" pending={pending} disabled={!name}>
            Race
          </Button>
        </form>

        <div className="-me-2 flex max-h-72 flex-col gap-2 overflow-x-hidden overflow-y-auto p-px pe-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              onRace();
            }}
            className={ROW}
          >
            <span
              aria-hidden="true"
              className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft"
            >
              👻
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="font-medium">Your own best run</span>
              <span className="text-xs text-fg-muted">With the week&apos;s fastest beside you</span>
            </span>
          </button>
          {ghosts.isPending ? (
            <Spinner />
          ) : ghosts.error ? (
            <p className="text-xs text-fg-muted">The list of players isn&apos;t available.</p>
          ) : ghosts.data.length === 0 ? (
            <p className="text-xs text-fg-muted">
              Nobody else has a run in {LANGUAGES[language].name} yet.
            </p>
          ) : (
            ghosts.data.map((ghost) => (
              <button
                key={ghost.username}
                type="button"
                disabled={pending}
                onClick={() => {
                  onRace(ghost.username);
                }}
                className={ROW}
              >
                <Avatar name={ghost.displayName} url={ghost.avatarUrl} size="sm" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">{ghost.displayName}</span>
                  <span className="truncate text-xs text-fg-muted">
                    @{ghost.username}
                    {ghost.friend && " · Friend"}
                  </span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {ghost.wpm} <span className="text-xs font-normal text-fg-muted">wpm</span>
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </dialog>
  );
}
