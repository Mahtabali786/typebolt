/**
 * Typed Socket.IO contract. Both `socket.io` (server) and `socket.io-client`
 * are parameterised with these maps so event names and payloads cannot drift.
 */

export interface TimeSyncPing {
  /** Client clock (ms since epoch) when the ping was sent. */
  clientSentAt: number;
}

export interface TimeSyncPong {
  clientSentAt: number;
  /** Server clock (ms since epoch) when the ping was handled. */
  serverTime: number;
}

export interface ServerToClientEvents {
  "session:ready": (payload: { socketId: string; serverTime: number }) => void;
}

export interface ClientToServerEvents {
  /** NTP-style clock sync used to align race countdowns across clients. */
  "time:ping": (payload: TimeSyncPing, ack: (pong: TimeSyncPong) => void) => void;
}
