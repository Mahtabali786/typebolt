"use client";

import { useEffect, type RefObject } from "react";

import { bindTypingInput } from "../lib/input-controller";
import { playKeySound } from "../lib/sound";
import type { TypingSession } from "../lib/typing-session";
import type { useTypingPreferences } from "./use-typing-preferences";

type Preferences = ReturnType<typeof useTypingPreferences>["preferences"];

/**
 * Connects the hidden textarea to a typing session: key actions go to the engine, with the
 * key sound, input flags (paste, autocorrect) and the first-keystroke callback. Shared by
 * the typing test and practice drills.
 */
export function useTypingInput(
  input: RefObject<HTMLTextAreaElement | null>,
  session: TypingSession,
  options: {
    blocked: boolean;
    preferences: Preferences;
    onFirstInput: () => void;
    onComposition: (text: string | null) => void;
    flash: (message: string) => void;
  },
): void {
  const { blocked, preferences, onFirstInput, onComposition, flash } = options;
  const { soundOnKeypress, soundStyle, soundVolume, errorSound } = preferences;

  useEffect(() => {
    const element = input.current;
    if (!element) return;
    return bindTypingInput(element, {
      onAction: (action) => {
        if (blocked) return;
        if (action.type === "insert" && session.engine.status === "idle") onFirstInput();
        const outcome = session.handle(action);
        if (action.type === "insert" && soundOnKeypress) {
          playKeySound(outcome.mistake, { style: soundStyle, volume: soundVolume, errorSound });
        }
        if (
          action.type !== "insert" &&
          !outcome.accepted &&
          !session.engine.config.allowBackspace
        ) {
          flash("Backspace is disabled in this challenge");
        }
      },
      onFlag: (flag) => {
        session.flag(flag);
        if (flag === "paste") flash("Pasting is not allowed in a test");
      },
      onComposition,
    });
  }, [
    input,
    session,
    blocked,
    flash,
    soundOnKeypress,
    soundStyle,
    soundVolume,
    errorSound,
    onFirstInput,
    onComposition,
  ]);
}
