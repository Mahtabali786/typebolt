"use client";

import { useEffect, useState } from "react";

import { serverNow } from "../lib/race";

/** The server's clock, re-read every `intervalMs` while `active` (otherwise left as is). */
export function useServerNow(offsetMs: number | undefined, active: boolean, intervalMs = 100) {
  const [now, setNow] = useState(() => serverNow(offsetMs));
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => {
      setNow(serverNow(offsetMs));
    }, intervalMs);
    return () => {
      clearInterval(timer);
    };
  }, [offsetMs, active, intervalMs]);
  return now;
}
