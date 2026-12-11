"use client";

import type { TournamentMatchEvent } from "@typinglab/shared";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { getSocket } from "@/lib/socket";

/**
 * Your tournament race is ready: go straight to it (its countdown is already running).
 * Mounted on the pages players wait on: the tournament, the race lobby and race rooms.
 */
export function TournamentMatchNotice() {
  const router = useRouter();
  useEffect(() => {
    const socket = getSocket();
    const onMatch = (event: TournamentMatchEvent) => {
      router.push(`/race/${event.code}`);
    };
    socket.on("tournament:match", onMatch);
    if (!socket.connected) socket.connect();
    return () => {
      socket.off("tournament:match", onMatch);
    };
  }, [router]);
  return null;
}
