"use client";

import { useEffect, useState } from "react";

import { getSocket } from "@/lib/socket";

import { bestClockSample, toClockSample, type ClockSample } from "../lib/clock-sync";

const SAMPLE_COUNT = 5;
const PING_TIMEOUT_MS = 2000;

/** Resolves to `undefined` instead of hanging when the server never acknowledges. */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | undefined> {
  let timer: number | undefined;
  const timeout = new Promise<undefined>((resolve) => {
    timer = window.setTimeout(resolve, ms);
  });
  return Promise.race([promise.catch(() => undefined), timeout]).finally(() => {
    clearTimeout(timer);
  });
}

export type ConnectionStatus = "connecting" | "connected" | "disconnected";

export interface ServerClockState {
  status: ConnectionStatus;
  clock: ClockSample | undefined;
}

/** Connects the shared socket and estimates the local clock's offset from server time. */
export function useServerClock(): ServerClockState {
  const [state, setState] = useState<ServerClockState>({
    status: "connecting",
    clock: undefined,
  });

  useEffect(() => {
    const socket = getSocket();
    let cancelled = false;

    async function synchronise(): Promise<void> {
      const samples: ClockSample[] = [];
      for (let i = 0; i < SAMPLE_COUNT && !cancelled; i++) {
        const pong = await withTimeout(
          socket.emitWithAck("time:ping", { clientSentAt: Date.now() }),
          PING_TIMEOUT_MS,
        );
        if (pong) samples.push(toClockSample(pong, Date.now()));
      }
      if (!cancelled) setState({ status: "connected", clock: bestClockSample(samples) });
    }

    const onConnect = () => {
      void synchronise();
    };
    const onDisconnect = () => {
      setState((previous) => ({ ...previous, status: "disconnected" }));
    };
    const onConnectError = () => {
      setState((previous) => ({ ...previous, status: "disconnected" }));
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);
    if (socket.connected) onConnect();
    else socket.connect();

    return () => {
      cancelled = true;
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);
    };
  }, []);

  return state;
}
