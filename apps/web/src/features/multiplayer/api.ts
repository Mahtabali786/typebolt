"use client";

import { publicRoomSummarySchema } from "@typinglab/shared";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { apiRequest } from "@/lib/api-client";

/** Open public rooms for the lobby, refreshed every few seconds. */
export function usePublicRooms() {
  return useQuery({
    queryKey: ["races", "public"],
    queryFn: ({ signal }) =>
      apiRequest("/races/public", z.array(publicRoomSummarySchema), { signal }),
    refetchInterval: 5000,
  });
}
