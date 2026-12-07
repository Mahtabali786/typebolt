"use client";

import { RACE_LIMITS } from "@typinglab/shared";
import { useCallback, useEffect, useRef } from "react";

import type { AppSocket } from "@/lib/socket";

const MIN_INTERVAL_MS = Math.ceil(1000 / (RACE_LIMITS.progressPerSecond / 2));

/**
 * Reports typed characters for the live progress bars, at most a few times a second (the
 * server drops anything faster). Display only: results come from the submitted keystrokes.
 */
export function useProgressReporter(socket: AppSocket, enabled: boolean): (chars: number) => void {
  const last = useRef({ sentAt: 0, chars: -1, queued: -1 });
  const timer = useRef<number | undefined>(undefined);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );

  return useCallback(
    (chars: number) => {
      if (!enabled) return;
      const state = last.current;
      const send = (value: number) => {
        if (value === state.chars) return;
        state.chars = value;
        state.sentAt = Date.now();
        socket.emit("race:progress", { chars: value });
      };
      const wait = state.sentAt + MIN_INTERVAL_MS - Date.now();
      if (wait <= 0) {
        send(chars);
        return;
      }
      state.queued = chars;
      if (timer.current !== undefined) return;
      timer.current = window.setTimeout(() => {
        timer.current = undefined;
        send(state.queued);
      }, wait);
    },
    [socket, enabled],
  );
}
