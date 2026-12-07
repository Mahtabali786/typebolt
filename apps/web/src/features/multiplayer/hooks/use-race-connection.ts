"use client";

import { useEffect, useState } from "react";

import { useAuth } from "@/features/auth/api";
import { refreshSession } from "@/lib/api-client";
import { getSocket, isSocketSignedIn, reconnectSocket, type AppSocket } from "@/lib/socket";

export type RaceConnectionStatus = "connecting" | "online" | "offline" | "signed-out";

/**
 * A signed-in socket for racing. The server authenticates the handshake from the access
 * cookie, so whenever it answers as a visitor or reports the session expired, the cookie
 * is renewed and the socket reconnects. Network drops reconnect automatically; the server
 * keeps the player's seat meanwhile and resends the room when they are back.
 */
export function useRaceConnection(): { socket: AppSocket; status: RaceConnectionStatus } {
  const { isAuthenticated, isLoading } = useAuth();
  const [status, setStatus] = useState<RaceConnectionStatus>(() =>
    isSocketSignedIn() ? "online" : "connecting",
  );
  const socket = getSocket();

  useEffect(() => {
    if (isLoading || !isAuthenticated) return;
    let cancelled = false;
    let renewing = false;

    /** Renews the access cookie once, then reconnects with it. */
    const renew = async () => {
      if (renewing) return;
      renewing = true;
      const renewed = await refreshSession();
      if (cancelled) return;
      if (renewed) reconnectSocket();
      else setStatus("signed-out");
    };

    const onReady = ({ signedIn }: { signedIn: boolean }) => {
      if (signedIn) {
        renewing = false;
        setStatus("online");
      } else void renew();
    };
    const onDisconnect = (reason: string) => {
      setStatus("offline");
      // The server closed the connection (e.g. the session ended): socket.io won't retry.
      if (reason === "io server disconnect") void renew();
    };
    const onConnectError = (error: Error) => {
      setStatus("offline");
      if (error.message === "UNAUTHORIZED") void renew();
    };
    const onExpired = () => {
      void renew();
    };

    socket.on("session:ready", onReady);
    socket.on("session:expired", onExpired);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);

    if (!isSocketSignedIn()) {
      // A connection opened before signing in is anonymous: reconnect to send the cookie.
      if (socket.connected) reconnectSocket();
      else socket.connect();
    }

    return () => {
      cancelled = true;
      socket.off("session:ready", onReady);
      socket.off("session:expired", onExpired);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);
    };
  }, [socket, isAuthenticated, isLoading]);

  if (!isLoading && !isAuthenticated) return { socket, status: "signed-out" };
  // `session:ready` may have arrived before this hook subscribed (another hook connected
  // the shared socket while the session was still loading): trust the socket's record.
  if (status === "connecting" && isSocketSignedIn()) return { socket, status: "online" };
  return { socket, status };
}
