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
import { track } from "@/lib/track";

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

/** Rooms already counted on this visit: coming back to one after a dropped connection isn't a new race. */
const counted = new Set<string>();

function countJoin(room: RoomState, via: "quick" | "link" | "ghost"): RoomState {
  if (!counted.has(room.code)) {
    counted.add(room.code);
    track("race_joined", { via });
  }
  return room;
}

/** Typed, acknowledged race requests over the shared socket. */
export function raceActions(socket: AppSocket) {
  return {
    create: (input: CreateRoomRequest): Promise<RoomState> =>
      settle(socket.emitWithAck("room:create", input)).then((room) => {
        counted.add(room.code);
        track("race_created", { language: room.settings.language });
        return room;
      }),
    join: (code: string): Promise<RoomState> =>
      settle(socket.emitWithAck("room:join", { code })).then((room) => countJoin(room, "link")),
    quick: (language: LanguageCode = "en"): Promise<RoomState> =>
      settle(socket.emitWithAck("room:quick", { language })).then((room) =>
        countJoin(room, "quick"),
      ),
    /** A race against your own best run (and the week's fastest), or a player's best run. */
    ghost: (language: LanguageCode = "en", username?: string): Promise<RoomState> =>
      settle(
        socket.emitWithAck("room:ghost", { language, ...(username !== undefined && { username }) }),
      ).then((room) => countJoin(room, "ghost")),
    /** A reaction to the room. */
    emote: (emote: RaceEmote): Promise<null> => settle(socket.emitWithAck("room:emote", { emote })),
    /** The same ghost race again (the site offers it for ghost races only). */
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
