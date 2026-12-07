"use client";

import type { QueueStatus } from "@typinglab/shared";
import { useCallback, useEffect, useMemo, useState } from "react";

import type { AppSocket } from "@/lib/socket";

import { raceErrorMessage } from "../lib/race";
import { raceActions } from "../lib/race-actions";

export type SearchState =
  | { kind: "idle" }
  | { kind: "searching"; status: QueueStatus }
  | { kind: "matched"; code: string }
  | { kind: "ended"; message: string };

/**
 * Quick match: searches for opponents of similar skill. The server owns the queue: it
 * sends the search status every second, then the matched room, or ends the search.
 */
export function useMatchmaking(socket: AppSocket) {
  const [state, setState] = useState<SearchState>({ kind: "idle" });
  const [pending, setPending] = useState(false);
  const actions = useMemo(() => raceActions(socket), [socket]);

  useEffect(() => {
    const onStatus = (status: QueueStatus) => {
      setState((current) =>
        current.kind === "searching" ? { kind: "searching", status } : current,
      );
    };
    const onMatched = ({ code }: { code: string }) => {
      setState({ kind: "matched", code });
    };
    const onEnded = ({ reason }: { reason: "timeout" | "cancelled" }) => {
      setState({
        kind: "ended",
        message:
          reason === "timeout"
            ? "No opponents found. Try again, or join a public room."
            : "The search was stopped.",
      });
    };
    socket.on("queue:status", onStatus);
    socket.on("queue:matched", onMatched);
    socket.on("queue:ended", onEnded);
    return () => {
      socket.off("queue:status", onStatus);
      socket.off("queue:matched", onMatched);
      socket.off("queue:ended", onEnded);
    };
  }, [socket]);

  const search = useCallback(async () => {
    setPending(true);
    try {
      const status = await actions.searchMatch("en");
      setState((current) => (current.kind === "matched" ? current : { kind: "searching", status }));
    } catch (error) {
      setState({ kind: "ended", message: raceErrorMessage(error) });
    } finally {
      setPending(false);
    }
  }, [actions]);

  const cancel = useCallback(async () => {
    setPending(true);
    try {
      await actions.cancelSearch();
      setState({ kind: "idle" });
    } catch (error) {
      setState({ kind: "ended", message: raceErrorMessage(error) });
    } finally {
      setPending(false);
    }
  }, [actions]);

  return { state, pending, search, cancel };
}
