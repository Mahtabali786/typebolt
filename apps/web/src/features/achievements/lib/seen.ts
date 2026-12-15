"use client";

import { useEffect, useState } from "react";

const KEY = "tl_rewards_seen";

function read(): Set<string> | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? new Set(JSON.parse(raw) as string[]) : null;
  } catch {
    return null;
  }
}

/**
 * Rewards unlocked since the gallery was last opened on this device, so they can be marked
 * "New". The first visit marks nothing (everything is new then, which says nothing).
 */
export function useSeenRewards(unlocked: readonly string[]): ReadonlySet<string> {
  // Read once, when the gallery opens; what's new stays marked while it's open.
  const [fresh] = useState<ReadonlySet<string>>(() => {
    const seen = typeof window === "undefined" ? null : read();
    return seen ? new Set(unlocked.filter((code) => !seen.has(code))) : new Set();
  });
  const key = unlocked.join(",");
  useEffect(() => {
    if (!key) return;
    const codes = key.split(",");
    try {
      localStorage.setItem(KEY, JSON.stringify(codes));
    } catch {
      // Private mode: nothing is marked new.
    }
  }, [key]);
  return fresh;
}
