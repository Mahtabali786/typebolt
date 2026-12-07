import "server-only";

import { API_PREFIX, dataEnvelope } from "@typinglab/shared";
import type { z } from "zod";

const apiUrl = process.env.API_URL ?? "http://localhost:4000";

/**
 * Server-side read of a public API endpoint (no cookies forwarded). Returns null on 404,
 * throws on other failures. Never cached: public cards can be withdrawn at any time.
 */
export async function fetchPublic<T extends z.ZodType>(
  path: string,
  schema: T,
): Promise<z.infer<T> | null> {
  const response = await fetch(`${apiUrl}${API_PREFIX}${path}`, { cache: "no-store" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`API request failed with status ${String(response.status)}`);
  const envelope = dataEnvelope(schema).parse(await response.json()) as { data: z.infer<T> };
  return envelope.data;
}
