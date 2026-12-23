import "server-only";

import { publicResultCardSchema, type PublicResultCard } from "@typinglab/shared";
import { cache } from "react";

import { fetchPublic } from "@/lib/server-api";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A shared result, or null. One request per render, shared by the page and its metadata. */
export const loadCard = cache(async (attemptId: string): Promise<PublicResultCard | null> =>
  UUID.test(attemptId) ? fetchPublic(`/share/results/${attemptId}`, publicResultCardSchema) : null,
);
