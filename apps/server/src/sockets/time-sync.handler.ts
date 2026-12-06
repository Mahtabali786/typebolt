import type { AppSocket } from "./index.js";

/** Answers clock-sync pings so clients can estimate their offset from server time. */
export function registerTimeSyncHandler(socket: AppSocket): void {
  socket.on("time:ping", (payload, ack) => {
    if (typeof ack !== "function" || typeof payload.clientSentAt !== "number") return;
    ack({ clientSentAt: payload.clientSentAt, serverTime: Date.now() });
  });
}
