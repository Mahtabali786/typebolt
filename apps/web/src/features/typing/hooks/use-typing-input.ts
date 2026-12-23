"use client";

import { useEffect, useRef, type RefObject } from "react";

import { bindTypingInput } from "../lib/input-controller";
import { loadSoundEngine, type SoundEngine } from "../lib/sound";
import { keyName, soundKeyOf, type SoundKey } from "../lib/sound/settings";
import type { TypingSession } from "../lib/typing-session";
import type { useTypingPreferences } from "./use-typing-preferences";

type Preferences = ReturnType<typeof useTypingPreferences>["preferences"];

/** Runs `run` when the page is idle (soon after, where requestIdleCallback is missing). */
function requestIdle(run: () => void): number {
  if (typeof window.requestIdleCallback === "function")
    return window.requestIdleCallback(run, { timeout: 2000 });
  return window.setTimeout(run, 300);
}

function cancelIdle(handle: number): void {
  if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(handle);
  window.clearTimeout(handle);
}

/** A key's sound already played on its keydown, so its typing action doesn't play it again. */
const SAME_PRESS_MS = 120;

/**
 * Connects the hidden textarea to a typing session: key actions go to the engine, with the
 * key sounds, input flags (paste, autocorrect) and the first-keystroke callback. Shared by
 * the typing test, races and practice drills.
 *
 * Sounds never touch the session: they play after the engine has taken the key, from
 * buffers rendered in advance, and the settings are read from a ref so changing them never
 * rebinds the input.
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
  const soundOn = preferences.soundOnKeypress && !preferences.sound.silent;
  const sound = useRef(preferences.sound);
  const engine = useRef<SoundEngine | null>(null);

  // The engine loads (and renders the first sounds) as soon as sound is on.
  useEffect(() => {
    sound.current = preferences.sound;
    if (!soundOn) return;
    let live = true;
    void loadSoundEngine().then((loaded) => {
      if (!live) return;
      engine.current = loaded;
      loaded.preloadSounds(sound.current);
      // The audio device opens while the page is idle, not on the first keystroke.
      idle = requestIdle(() => {
        if (live) loaded.warmAudio();
      });
    });
    let idle = 0;
    return () => {
      live = false;
      cancelIdle(idle);
    };
  }, [soundOn, preferences.sound]);

  const soundEnabled = useRef(soundOn);
  useEffect(() => {
    soundEnabled.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    const element = input.current;
    if (!element) return;
    let repeating = false;
    const pressed: Partial<Record<SoundKey, number>> = {};
    const play = (key: SoundKey, flags: { mistake?: boolean; repeat?: boolean } = {}) => {
      if (soundEnabled.current) engine.current?.playKey(key, sound.current, flags);
    };

    // Keys that type nothing (Shift, Tab, arrows…) and Enter and Backspace sound on keydown.
    const onKeyDown = (event: KeyboardEvent) => {
      repeating = event.repeat;
      if (blocked || event.isComposing) return;
      const key = soundKeyOf(keyName(event));
      if (!key) return;
      pressed[key] = performance.now();
      play(key, { repeat: event.repeat });
    };
    element.addEventListener("keydown", onKeyDown);

    const unbind = bindTypingInput(element, {
      onAction: (action) => {
        if (blocked) return;
        if (action.type === "insert" && session.engine.status === "idle") onFirstInput();
        const outcome = session.handle(action);
        const recently = (key: SoundKey) =>
          performance.now() - (pressed[key] ?? -Infinity) < SAME_PRESS_MS;
        if (action.type === "insert") {
          if (action.text === "\n") {
            if (!recently("enter")) play("enter");
          } else {
            play(action.text === " " ? "space" : "char", {
              mistake: outcome.mistake,
              repeat: repeating,
            });
          }
        } else if (!recently("backspace")) {
          // Phones' keyboards often send no Backspace keydown.
          play("backspace");
        }
        // Races: a space after a wrong word doesn't move on until the word is fixed.
        if (
          action.type === "insert" &&
          (action.text === " " || action.text === "\n") &&
          outcome.mistake &&
          session.engine.config.correctWords
        ) {
          flash("Fix the word to move on");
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
    return () => {
      element.removeEventListener("keydown", onKeyDown);
      unbind();
    };
  }, [input, session, blocked, flash, onFirstInput, onComposition]);
}
