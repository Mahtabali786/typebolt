import {
  createRoomSchema,
  emptySchema,
  joinRoomSchema,
  quickRaceSchema,
  RACE_LIMITS,
  raceProgressSchema,
  setReadySchema,
  updateSettingsSchema,
} from "@typinglab/shared";

import { bindAcked, bindVolatile } from "../../sockets/events.js";
import type { AppSocket } from "../../sockets/index.js";
import type { RaceService } from "./race.service.js";

/** Wires one socket's race events to the service. Every payload is validated first. */
export function registerRaceHandlers(socket: AppSocket, race: RaceService): void {
  bindAcked(socket, "room:create", createRoomSchema, (input, auth) =>
    race.create(auth.userId, input),
  );
  bindAcked(socket, "room:join", joinRoomSchema, (input, auth) =>
    race.join(auth.userId, input.code),
  );
  bindAcked(socket, "room:quick", quickRaceSchema, (input, auth) =>
    race.quick(auth.userId, input.language),
  );
  bindAcked(socket, "room:leave", emptySchema, (_input, auth) => race.leave(auth.userId));
  bindAcked(socket, "room:ready", setReadySchema, (input, auth) =>
    race.setReady(auth.userId, input.ready),
  );
  bindAcked(socket, "room:start", emptySchema, (_input, auth) => race.start(auth.userId));
  bindAcked(socket, "room:settings", updateSettingsSchema, (input, auth) =>
    race.updateSettings(auth.userId, input),
  );
  bindVolatile(
    socket,
    "race:progress",
    raceProgressSchema,
    (input, auth) => {
      race.progress(auth.userId, input.chars);
    },
    { perSecond: RACE_LIMITS.progressPerSecond, burst: RACE_LIMITS.progressPerSecond },
  );

  const { auth } = socket.data;
  if (!auth) return;
  race.connected(auth.userId, socket.id);
  socket.on("disconnect", () => {
    race.disconnected(auth.userId, socket.id);
  });
}
