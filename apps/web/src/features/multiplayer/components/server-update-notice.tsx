"use client";

import { useSyncExternalStore } from "react";

import { Alert } from "@/components/ui/alert";
import { onServerDraining, serverDrainingUntil } from "@/lib/socket";

/**
 * Shown while the race server winds down before a restart (a deploy): races under way
 * finish, new ones open again once it's back. The socket reconnects on its own after.
 */
export function ServerUpdateNotice() {
  const until = useSyncExternalStore(onServerDraining, serverDrainingUntil, () => null);
  if (until === null) return null;
  return (
    <Alert tone="info">
      TypeBolt is updating. Races already running finish normally; new races open again in a minute
      or two, and this page reconnects by itself.
    </Alert>
  );
}
