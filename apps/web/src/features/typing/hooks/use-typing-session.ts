"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import type { EngineSnapshot } from "@typinglab/shared";

import type { TypingSession } from "../lib/typing-session";

/**
 * Creates a TypingSession whenever `key` changes (a restart or new settings) and subscribes
 * React to its snapshots. The session owns all timing and scoring. With `ticks: false` the snapshot changes only on
 * keystrokes and status changes, not on the clock: read the live clock and stats with
 * `useLiveSnapshot` in a small component instead.
 */
export function useTypingSession(
  create: () => TypingSession,
  key: string,
  { ticks = true }: { ticks?: boolean } = {},
) {
  const { session } = useSession(create, key);
  const read = ticks ? session.getSnapshot : session.getTextSnapshot;
  const snapshot = useSyncExternalStore(session.subscribe, read, read);
  return { session, snapshot };
}

/**
 * The session alone, without subscribing: the caller reads what it needs with
 * `useSessionStatus`, `useTextSnapshot` or `useLiveSnapshot`, so a keystroke re-renders only
 * the parts that show it.
 */
export function useSession(create: () => TypingSession, key: string) {
  const [current, setCurrent] = useState(() => ({ key, session: create() }));

  // React's "reset state when a prop changes" pattern: derive a new session during render.
  let active = current;
  if (current.key !== key) {
    active = { key, session: create() };
    setCurrent(active);
  }
  const { session } = active;

  useEffect(
    () => () => {
      session.dispose();
    },
    [session],
  );
  return { session };
}

/** The snapshot as of the last keystroke (not the clock): for the text and the keyboard. */
export function useTextSnapshot(session: TypingSession) {
  return useSyncExternalStore(session.subscribe, session.getTextSnapshot, session.getTextSnapshot);
}

/** Only the test's status: a component reading this re-renders a handful of times a test. */
export function useSessionStatus(session: TypingSession) {
  const read = () => session.getTextSnapshot().status;
  return useSyncExternalStore(session.subscribe, read, read);
}

/** The session's snapshot on every update, clock ticks included (stats, timer, progress). */
export function useLiveSnapshot(session: TypingSession) {
  return useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
}

/**
 * The live snapshot (clock ticks included), rendered just after the frame that shows each
 * keystroke: the stats and progress bar never delay a letter reaching the screen.
 */
export function useDeferredLiveSnapshot(session: TypingSession): EngineSnapshot {
  const [state, setState] = useState(() => ({ session, snapshot: session.getSnapshot() }));
  useEffect(() => {
    let frame = 0;
    let timer = 0;
    const flush = () => {
      frame = 0;
      timer = 0;
      setState({ session, snapshot: session.getSnapshot() });
    };
    const unsubscribe = session.subscribe(() => {
      // A status change (start, finish) shows at once; anything else after the next paint.
      if (session.getSnapshot().status !== state.snapshot.status) {
        cancelAnimationFrame(frame);
        clearTimeout(timer);
        flush();
        return;
      }
      frame ||= requestAnimationFrame(() => {
        timer = window.setTimeout(flush, 0);
      });
    });
    return () => {
      unsubscribe();
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [session, state.snapshot.status]);
  return state.session === session ? state.snapshot : session.getSnapshot();
}

/**
 * The text snapshot, rendered off the keystroke's critical path. A keystroke that `fast`
 * can show by itself (letters of the current word, or a space on to the next word on the
 * same line: colours and the caret, set on the DOM directly) is painted at once, and React
 * renders the same state just after that frame. Anything else (a new line, an extra
 * letter, backspace into the last word) renders at once as usual.
 * Without `fast`, every update waits for the next frame (the keyboard guide).
 */
export function useDeferredText(
  session: TypingSession,
  fast?: (previous: EngineSnapshot, next: EngineSnapshot) => boolean,
  /** Undoes the fast path's own changes before a render it didn't take (see FastText). */
  revert?: () => void,
): EngineSnapshot {
  const [state, setState] = useState(() => ({ session, snapshot: session.getTextSnapshot() }));
  const fastRef = useLatest(fast);
  const revertRef = useLatest(revert);

  useEffect(() => {
    let shown = session.getTextSnapshot();
    let frame = 0;
    let timer = 0;
    const flush = () => {
      frame = 0;
      timer = 0;
      setState({ session, snapshot: session.getTextSnapshot() });
    };
    const later = () => {
      // After the frame that shows the keystroke: a task after the next paint.
      frame ||= requestAnimationFrame(() => {
        timer = window.setTimeout(flush, 0);
      });
    };
    const unsubscribe = session.subscribe(() => {
      const next = session.getTextSnapshot();
      if (next === shown) return;
      const previous = shown;
      shown = next;
      const patch = fastRef.current;
      if (!patch) {
        later();
        return;
      }
      if (patch(previous, next)) later();
      else {
        cancelAnimationFrame(frame);
        clearTimeout(timer);
        revertRef.current?.();
        flush();
      }
    });
    return () => {
      unsubscribe();
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [session, fastRef, revertRef]);

  // A new session shows its own text at once.
  return state.session === session ? state.snapshot : session.getTextSnapshot();
}

/** A ref that always holds the latest value (for listeners set up once). */
function useLatest<T>(value: T) {
  const [ref] = useState(() => ({ current: value }));
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}
