import {
  createRoomSchema,
  emptySchema,
  joinRoomSchema,
  queueJoinSchema,
  quickRaceSchema,
  RACE_LIMITS,
  raceProgressSchema,
  setReadySchema,
  updateSettingsSchema,
} from "@typinglab/shared";

import { bindAcked } from "../../sockets/events.js";
import type { AppSocket } from "../../sockets/index.js";
import type { MatchmakingService } from "./race.matchmaking.js";
import type { RaceService } from "./race.service.js";

/** Wires one socket's race and matchmaking events to the services. Payloads are validated first. */
export function registerRaceHandlers(
  socket: AppSocket,
  race: RaceService,
  matchmaking: MatchmakingService,
  hasOtherSockets: (userId: string) => boolean,
): void {
  // Entering a room ends any quick-match search: one activity per player.
  bindAcked(socket, "room:create", createRoomSchema, async (input, auth) => {
    await matchmaking.leave(auth.userId);
    return race.create(auth.userId, input);
  });
  bindAcked(socket, "room:join", joinRoomSchema, async (input, auth) => {
    await matchmaking.leave(auth.userId);
    return race.join(auth.userId, input.code);
  });
  bindAcked(socket, "room:quick", quickRaceSchema, async (input, auth) => {
    await matchmaking.leave(auth.userId);
    return race.quick(auth.userId, input.language);
  });
  bindAcked(socket, "room:rematch", emptySchema, async (_input, auth) => {
    await matchmaking.leave(auth.userId);
    return race.rematch(auth.userId);
  });
  bindAcked(socket, "room:leave", emptySchema, (_input, auth) => race.leave(auth.userId));
  bindAcked(socket, "room:start", emptySchema, (_input, auth) => race.hostStart(auth.userId));
  bindAcked(socket, "room:ready", setReadySchema, (input, auth) =>
    race.setReady(auth.userId, input.ready),
  );
  bindAcked(socket, "room:settings", updateSettingsSchema, (input, auth) =>
    race.updateSettings(auth.userId, input),
  );
  bindAcked(
    socket,
    "race:progress",
    raceProgressSchema,
    (input, auth) => race.progress(auth.userId, input.from, input.events),
    { perSecond: RACE_LIMITS.progressPerSecond, burst: RACE_LIMITS.progressPerSecond },
  );
  bindAcked(socket, "queue:join", queueJoinSchema, (input, auth) =>
    matchmaking.join(auth.userId, input.language),
  );
  bindAcked(socket, "queue:leave", emptySchema, async (_input, auth) => {
    await matchmaking.leave(auth.userId);
    return null;
  });

  const { auth } = socket.data;
  if (!auth) return;
  race.connected(auth.userId, socket.id);
  socket.on("disconnect", () => {
    race.disconnected(auth.userId, socket.id);
    // Searching needs someone to start the race with: a user with no open tab stops.
    if (!hasOtherSockets(auth.userId)) void matchmaking.leave(auth.userId);
  });
}
