import {
  createRoomSchema,
  emptySchema,
  ghostRaceSchema,
  joinRoomSchema,
  queueJoinSchema,
  quickRaceSchema,
  RACE_LIMITS,
  roomCodeSchema,
  raceProgressSchema,
  inviteFriendSchema,
  sendEmoteSchema,
  setReadySchema,
  updateSettingsSchema,
} from "@typinglab/shared";

import { bindAcked, SocketError } from "../../sockets/events.js";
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
  bindAcked(socket, "room:ghost", ghostRaceSchema, async (input, auth) => {
    await matchmaking.leave(auth.userId);
    return race.ghost(auth.userId, input.language, input.username);
  });
  bindAcked(socket, "room:rematch", emptySchema, async (_input, auth) => {
    await matchmaking.leave(auth.userId);
    return race.rematch(auth.userId);
  });
  bindAcked(socket, "room:leave", emptySchema, (_input, auth) => race.leave(auth.userId));
  bindAcked(
    socket,
    "room:emote",
    sendEmoteSchema,
    (input, auth) => race.emote(auth.userId, input.emote),
    // A reaction now and then, not a stream.
    { perSecond: 1, burst: 3 },
  );
  bindAcked(
    socket,
    "room:invite",
    inviteFriendSchema,
    (input, auth) => race.invite(auth.userId, input.username),
    { perSecond: 1, burst: 5 },
  );
  bindAcked(socket, "friends:online", emptySchema, (_input, auth) =>
    race.onlineFriends(auth.userId),
  );
  bindAcked(socket, "queue:party", emptySchema, (_input, auth) => {
    race.assertOpen();
    return matchmaking.joinParty(auth.userId);
  });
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
  bindAcked(socket, "queue:join", queueJoinSchema, (input, auth) => {
    race.assertOpen();
    return matchmaking.join(auth.userId, input.language);
  });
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

/**
 * Watching a race: open to visitors too (no seat, no account), so it doesn't go through
 * `bindAcked`. The socket follows the room's broadcasts until it unwatches or disconnects.
 */
export function registerWatchHandlers(
  socket: AppSocket,
  race: RaceService,
  channel: (code: string) => string,
): void {
  let watching: string | null = null;
  const stop = () => {
    if (watching) void socket.leave(channel(watching));
    watching = null;
  };
  socket.on("room:watch", (payload, ack) => {
    if (typeof ack !== "function") return;
    const parsed = roomCodeSchema.safeParse((payload as { code?: unknown } | undefined)?.code);
    if (!parsed.success) {
      ack({ ok: false, error: { code: "VALIDATION_FAILED", message: "Not a room code" } });
      return;
    }
    try {
      const state = race.watchable(parsed.data);
      stop();
      watching = parsed.data;
      void socket.join(channel(parsed.data));
      ack({ ok: true, data: state });
    } catch (error) {
      const known = error instanceof SocketError;
      ack({
        ok: false,
        error: {
          code: known ? error.code : "INTERNAL_ERROR",
          message: known ? error.message : "Something went wrong",
        },
      });
    }
  });
  socket.on("room:unwatch", (_payload, ack) => {
    stop();
    if (typeof ack === "function") ack({ ok: true, data: null });
  });
}
