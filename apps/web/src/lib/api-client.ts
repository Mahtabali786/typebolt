import { API_PREFIX, apiErrorSchema, dataEnvelope, type ErrorCode } from "@typinglab/shared";
import type { z } from "zod";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
    /** Server correlation id; quote it when reporting a problem. */
    readonly requestId?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type QueryValue = string | number | boolean | undefined;

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

/**
 * Calls the versioned TypingLab API through the same-origin `/api` proxy, validates the
 * `{ data }` envelope against a shared Zod schema and returns `data`, so components only
 * ever see typed values. Errors become `ApiError` with the server's code and request id.
 */
export async function apiRequest<TSchema extends z.ZodType>(
  path: string,
  schema: TSchema,
  { method = "GET", query, body, signal }: RequestOptions = {},
): Promise<z.infer<TSchema>> {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) search.set(key, String(value));
  }
  const qs = search.size > 0 ? `?${search.toString()}` : "";

  const init: RequestInit = {
    method,
    credentials: "include",
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
  };
  if (body !== undefined) init.body = JSON.stringify(body);
  if (signal) init.signal = signal;

  const response = await fetch(`${API_PREFIX}${path}${qs}`, init);
  const json: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const parsed = apiErrorSchema.safeParse(json);
    if (parsed.success) {
      const { code, message, details, requestId } = parsed.data.error;
      throw new ApiError(response.status, code, message, details, requestId);
    }
    throw new ApiError(
      response.status,
      response.status >= 500 ? "SERVICE_UNAVAILABLE" : "BAD_REQUEST",
      `Request failed with status ${response.status}`,
    );
  }

  const envelope = dataEnvelope(schema).parse(json) as { data: z.infer<TSchema> };
  return envelope.data;
}
