import { limiter } from "./events.js";
import type { AppSocket } from "./index.js";

/**
 * Answers clock-sync pings so clients can estimate their offset from server time. Open to
 * visitors, so the payload is checked by hand (any value may arrive) and pings are limited
 * per connection: a client syncs with a handful of pings, never a stream.
 */
export function registerTimeSyncHandler(socket: AppSocket): void {
  // Up to three clock hooks may share a socket, each sending five pings on connect.
  const allow = limiter(10, 30);
  socket.on("time:ping", (payload: unknown, ack: unknown) => {
    if (typeof ack !== "function" || !allow()) return;
    const sentAt = (payload as { clientSentAt?: unknown } | null)?.clientSentAt;
    if (typeof sentAt !== "number" || !Number.isFinite(sentAt)) return;
    (ack as (pong: { clientSentAt: number; serverTime: number }) => void)({
      clientSentAt: sentAt,
      serverTime: Date.now(),
    });
  });
}
