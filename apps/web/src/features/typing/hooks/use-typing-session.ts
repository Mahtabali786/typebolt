"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import type { TypingSession } from "../lib/typing-session";

/**
 * Creates a TypingSession whenever `key` changes (a restart or new settings) and subscribes
 * React to its snapshots. The session owns all timing and scoring.
 */
export function useTypingSession(create: () => TypingSession, key: string) {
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
  const snapshot = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
    session.getSnapshot,
  );
  return { session, snapshot };
}
