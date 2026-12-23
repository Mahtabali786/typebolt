"use client";

import { LANGUAGE_CODES, LANGUAGES, type LanguageCode } from "@typinglab/shared";
import { useEffect, useRef, useState } from "react";

import { Spinner } from "@/components/ui/spinner";
import { cx } from "@/lib/cx";

interface QuickJoinButtonProps {
  language: LanguageCode;
  onLanguage: (language: LanguageCode) => void;
  /** Players waiting in open public rooms, per language. */
  waiting: Record<string, number>;
  disabled: boolean;
  pending: boolean;
  onJoin: () => void;
}

/**
 * Quick Join: the next public race in the language shown on the button. The arrow beside it
 * opens the language menu, with how many players wait in each language.
 */
export function QuickJoinButton({
  language,
  onLanguage,
  waiting,
  disabled,
  pending,
  onJoin,
}: QuickJoinButtonProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === "Escape"
          : !root.current?.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={root} className="relative flex">
      <button
        type="button"
        disabled={disabled || pending}
        onClick={onJoin}
        className="flex min-w-32 flex-1 flex-col items-center justify-center rounded-s-lg bg-accent px-5 py-1.5 text-accent-fg hover:opacity-90 disabled:opacity-60"
      >
        <span className="flex items-center gap-2 text-sm font-semibold">
          {pending && <Spinner />} Quick Join
        </span>
        <span className="text-[11px] opacity-95">{LANGUAGES[language].name}</span>
      </button>
      <button
        type="button"
        aria-label="Quick Join language"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => {
          setOpen((current) => !current);
        }}
        className="rounded-e-lg border-s border-accent-fg/25 bg-accent px-2.5 text-accent-fg hover:opacity-90 disabled:opacity-60"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 fill-current">
          <path d="M5.5 7.5 10 12l4.5-4.5" stroke="currentColor" strokeWidth="1.8" fill="none" />
        </svg>
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Quick Join language"
          className="absolute end-0 top-full z-20 mt-2 max-h-[min(24rem,60vh)] w-64 overflow-y-auto overscroll-contain rounded-(--radius-card) border border-border bg-surface p-1 shadow-lg"
        >
          {LANGUAGE_CODES.map((code) => {
            const count = waiting[code] ?? 0;
            return (
              <button
                key={code}
                type="button"
                role="menuitemradio"
                aria-checked={code === language}
                onClick={() => {
                  onLanguage(code);
                  setOpen(false);
                }}
                className={cx(
                  "flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-start text-sm hover:bg-surface-muted",
                  code === language && "bg-accent-soft",
                )}
              >
                <span className="flex items-baseline gap-2">
                  <span className="w-3 text-accent">{code === language ? "✓" : ""}</span>
                  <span className="font-medium">{LANGUAGES[code].name}</span>
                  {count > 0 && <span className="text-xs text-fg-muted">{count} waiting</span>}
                </span>
                <span className="text-xs text-fg-muted">{LANGUAGES[code].nativeName}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
