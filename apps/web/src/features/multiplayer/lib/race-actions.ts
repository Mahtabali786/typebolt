import type { Ack, CreateRoomRequest, RaceSettings, RoomState } from "@typinglab/shared";

import type { AppSocket } from "@/lib/socket";

import { RaceRequestError, unwrapAck } from "./race";

const REQUEST_TIMEOUT_MS = 8000;

/** Resolves with the acknowledged data; a timeout or refusal becomes a `RaceRequestError`. */
async function settle<T>(pending: Promise<Ack<T>>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new RaceRequestError("TIMEOUT", "The server didn't answer"));
    }, REQUEST_TIMEOUT_MS);
  });
  try {
    return unwrapAck(await Promise.race([pending, timeout]));
  } finally {
    clearTimeout(timer);
  }
}

/** Typed, acknowledged race requests over the shared socket. */
export function raceActions(socket: AppSocket) {
  return {
    create: (input: CreateRoomRequest): Promise<RoomState> =>
      settle(socket.emitWithAck("room:create", input)),
    join: (code: string): Promise<RoomState> => settle(socket.emitWithAck("room:join", { code })),
    quick: (language: "en" | "ur" = "en"): Promise<RoomState> =>
      settle(socket.emitWithAck("room:quick", { language })),
    leave: (): Promise<null> => settle(socket.emitWithAck("room:leave", {})),
    ready: (ready: boolean): Promise<RoomState> =>
      settle(socket.emitWithAck("room:ready", { ready })),
    start: (): Promise<RoomState> => settle(socket.emitWithAck("room:start", {})),
    settings: (settings: Partial<RaceSettings>, maxPlayers?: number): Promise<RoomState> =>
      settle(
        socket.emitWithAck("room:settings", {
          settings,
          ...(maxPlayers !== undefined && { maxPlayers }),
        }),
      ),
  };
}

export type RaceActions = ReturnType<typeof raceActions>;
