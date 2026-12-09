"use client";

import { useEffect, useRef, useState } from "react";

import { CaretSection, FontSection, RaceSection } from "@/features/typing/components/look-settings";
import { EffectsSection } from "@/features/typing/components/effects-settings";
import { MotionSection } from "@/features/typing/components/motion-settings";
import { useTypingPreferences } from "@/features/typing/hooks/use-typing-preferences";

/**
 * The race's display gear: text font and size, lines shown, caret, motion and
 * your racing character. These are the
 * player's typing preferences (the same as on the typing test and in Settings → Typing), so
 * a change here follows them everywhere.
 */
export function RaceDisplaySettings() {
  const { preferences, update } = useTypingPreferences();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      const outside =
        event instanceof KeyboardEvent
          ? event.key === "Escape"
          : !root.current?.contains(event.target as Node);
      if (outside) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const look = {
    caretStyle: preferences.caretStyle,
    smoothCaret: preferences.smoothCaret,
    display: preferences.display,
  };

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-label="Display settings"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => {
          setOpen((current) => !current);
        }}
        className="flex size-8 items-center justify-center rounded-full text-fg-muted hover:bg-surface-muted hover:text-fg"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px]">
          <path
            fill="currentColor"
            d="M19.4 13a7.7 7.7 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-1.7-1L15 3.5h-4L10.7 6a7.6 7.6 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.7 7.7 0 0 0 0 2l-2 1.6 2 3.4 2.4-1c.5.4 1.1.7 1.7 1l.3 2.5h4l.3-2.5c.6-.3 1.2-.6 1.7-1l2.4 1 2-3.4zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"
            transform="translate(-1 0)"
          />
        </svg>
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Display settings"
          className="absolute end-0 top-full z-30 mt-2 max-h-[70vh] w-[min(26rem,calc(100vw-2rem))] overflow-y-auto rounded-(--radius-card) border border-border bg-surface px-4 py-2 shadow-xl"
        >
          <p className="pt-2 text-xs text-fg-muted">
            Your typing preferences: they apply to races and tests alike.
          </p>
          <div className="divide-y divide-border">
            <FontSection value={look} update={update} />
            <CaretSection value={look} update={update} />
            <MotionSection value={look} update={update} />
            <EffectsSection value={look} update={update} />
            <RaceSection value={look} update={update} />
          </div>
        </div>
      )}
    </div>
  );
}
