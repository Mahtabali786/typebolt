import type {
  Ack,
  LanguageCode,
  CreateRoomRequest,
  EngineEvent,
  ProgressAck,
  QueueStatus,
  RaceEmote,
  RaceSettings,
  RoomState,
} from "@typinglab/shared";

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
    quick: (language: LanguageCode = "en"): Promise<RoomState> =>
      settle(socket.emitWithAck("room:quick", { language })),
    /** A race against your own best run (and the week's fastest). */
    ghost: (language: LanguageCode = "en"): Promise<RoomState> =>
      settle(socket.emitWithAck("room:ghost", { language })),
    /** A reaction to the room. */
    emote: (emote: RaceEmote): Promise<null> => settle(socket.emitWithAck("room:emote", { emote })),
    rematch: (): Promise<RoomState> => settle(socket.emitWithAck("room:rematch", {})),
    leave: (): Promise<null> => settle(socket.emitWithAck("room:leave", {})),
    /** Host only: start a room that waits for its host. */
    start: (): Promise<RoomState> => settle(socket.emitWithAck("room:start", {})),
    ready: (ready: boolean): Promise<RoomState> =>
      settle(socket.emitWithAck("room:ready", { ready })),
    settings: (settings: Partial<RaceSettings>, maxPlayers?: number): Promise<RoomState> =>
      settle(
        socket.emitWithAck("room:settings", {
          settings,
          ...(maxPlayers !== undefined && { maxPlayers }),
        }),
      ),
    progress: (from: number, events: EngineEvent[]): Promise<ProgressAck> =>
      settle(socket.emitWithAck("race:progress", { from, events })),
    searchMatch: (language: LanguageCode = "en"): Promise<QueueStatus> =>
      settle(socket.emitWithAck("queue:join", { language })),
    cancelSearch: (): Promise<null> => settle(socket.emitWithAck("queue:leave", {})),
    searchAsParty: (): Promise<QueueStatus> => settle(socket.emitWithAck("queue:party", {})),
  };
}

export type RaceActions = ReturnType<typeof raceActions>;
