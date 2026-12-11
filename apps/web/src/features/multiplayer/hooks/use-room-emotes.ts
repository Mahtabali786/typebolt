"use client";

import type { RaceEmote } from "@typinglab/shared";
import { useEffect, useState } from "react";

import type { AppSocket } from "@/lib/socket";

/** How long a reaction stays on screen. */
export const EMOTE_SHOW_MS = 2600;
/** The most shown at once (the oldest go first). */
const EMOTES_MAX = 6;

export interface ShownEmote {
  id: number;
  username: string;
  emote: RaceEmote;
}

let nextId = 0;

/** Reactions sent to the room, each kept for a moment. */
export function useRoomEmotes(socket: AppSocket, code: string): ShownEmote[] {
  const [shown, setShown] = useState<ShownEmote[]>([]);
  useEffect(() => {
    const timers = new Set<number>();
    const onEmote = (event: { code: string; username: string; emote: RaceEmote }) => {
      if (event.code !== code) return;
      const item = { id: nextId++, username: event.username, emote: event.emote };
      setShown((current) => [...current, item].slice(-EMOTES_MAX));
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        setShown((current) => current.filter((entry) => entry.id !== item.id));
      }, EMOTE_SHOW_MS);
      timers.add(timer);
    };
    socket.on("room:emote", onEmote);
    return () => {
      socket.off("room:emote", onEmote);
      for (const timer of timers) clearTimeout(timer);
    };
  }, [socket, code]);
  return shown;
}
