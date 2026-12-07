import "server-only";

import { API_PREFIX, dataEnvelope } from "@typinglab/shared";
import type { z } from "zod";

const apiUrl = process.env.API_URL ?? "http://localhost:4000";

/**
 * Server-side read of public catalogue data (courses, exams) for static pages and the
 * sitemap. Cached by Next.js for `revalidate` seconds. Returns null when the API is
 * unreachable (for example during a build without a database), so pages degrade to their
 * static content instead of failing.
 */
export async function fetchCatalogue<T extends z.ZodType>(
  path: string,
  schema: T,
  revalidate = 3600,
): Promise<z.infer<T> | null> {
  try {
    const response = await fetch(`${apiUrl}${API_PREFIX}${path}`, { next: { revalidate } });
    if (!response.ok) return null;
    const parsed = dataEnvelope(schema).safeParse(await response.json());
    return parsed.success ? (parsed.data as { data: z.infer<T> }).data : null;
  } catch {
    return null;
  }
}
