import {
  API_PREFIX,
  pageEnvelope,
  type PaginationMeta,
  apiErrorSchema,
  CSRF_HEADER,
  dataEnvelope,
  type ErrorCode,
  type ValidationIssue,
} from "@typinglab/shared";
import type { z } from "zod";

import { ensureCsrfToken } from "./csrf";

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

  /** Field-level issues from 422/409 responses, keyed by field name (`body.` stripped). */
  fieldErrors(): Record<string, string> {
    if (!Array.isArray(this.details)) return {};
    const errors: Record<string, string> = {};
    for (const issue of this.details as ValidationIssue[]) {
      const field = issue.path.replace(/^(body|query|params)\.?/, "");
      if (field && !(field in errors)) errors[field] = issue.message;
    }
    return errors;
  }
}

type QueryValue = string | number | boolean | undefined;
type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface RequestOptions {
  method?: Method;
  query?: Record<string, QueryValue>;
  /** JSON-serialisable value, or a Blob/File sent as-is with its own content type. */
  body?: unknown;
  signal?: AbortSignal;
}

let refreshInFlight: Promise<boolean> | undefined;
const sessionExpiredListeners = new Set<() => void>();

/** Notified when the session could not be refreshed (the user must sign in again). */
export function onSessionExpired(listener: () => void): () => void {
  sessionExpiredListeners.add(listener);
  return () => {
    sessionExpiredListeners.delete(listener);
  };
}

/**
 * Exchanges the refresh cookie for new credentials. Concurrent callers share one request,
 * so a burst of expired-token responses triggers a single rotation.
 */
export function refreshSession(): Promise<boolean> {
  refreshInFlight ??= (async () => {
    try {
      const csrf = await ensureCsrfToken();
      const response = await fetch(`${API_PREFIX}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: csrf ? { [CSRF_HEADER]: csrf } : {},
      });
      return response.ok;
    } catch {
      return false;
    } finally {
      refreshInFlight = undefined;
    }
  })();
  return refreshInFlight;
}

async function send(path: string, options: RequestOptions): Promise<Response> {
  const { method = "GET", query, body, signal } = options;
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) search.set(key, String(value));
  }
  const qs = search.size > 0 ? `?${search.toString()}` : "";

  const headers: Record<string, string> = {};
  const init: RequestInit = { method, credentials: "include", headers };
  if (body instanceof Blob) {
    headers["Content-Type"] = body.type;
    init.body = body;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  if (method !== "GET") {
    const csrf = await ensureCsrfToken();
    if (csrf) headers[CSRF_HEADER] = csrf;
  }
  if (signal) init.signal = signal;

  return fetch(`${API_PREFIX}${path}${qs}`, init);
}

async function toApiError(response: Response): Promise<ApiError> {
  const json: unknown = await response.json().catch(() => null);
  const parsed = apiErrorSchema.safeParse(json);
  if (parsed.success) {
    const { code, message, details, requestId } = parsed.data.error;
    return new ApiError(response.status, code, message, details, requestId);
  }
  return new ApiError(
    response.status,
    response.status >= 500 ? "SERVICE_UNAVAILABLE" : "BAD_REQUEST",
    response.status >= 500
      ? "The server is unavailable. Please try again."
      : `Request failed with status ${response.status}`,
  );
}

/** 401s that a refresh can fix. (Wrong-password errors use INVALID_CREDENTIALS instead.) */
const REFRESHABLE: ReadonlySet<ErrorCode> = new Set(["TOKEN_EXPIRED", "UNAUTHORIZED"]);

/**
 * Sends a request, transparently refreshing credentials once on a 401. Both codes matter:
 * the browser drops the access cookie the moment it expires, so a stale session usually
 * arrives with no token at all (UNAUTHORIZED) rather than an expired one (TOKEN_EXPIRED).
 * Auth endpoints are excluded: they manage the session themselves.
 */
async function sendWithRefresh(path: string, options: RequestOptions): Promise<Response> {
  let response = await send(path, options);
  if (response.status === 401 && !path.startsWith("/auth/")) {
    const error = await toApiError(response.clone());
    if (REFRESHABLE.has(error.code)) {
      if (await refreshSession()) {
        response = await send(path, options);
      } else {
        for (const listener of sessionExpiredListeners) listener();
      }
    }
  }
  return response;
}

/**
 * Calls the versioned API through the same-origin `/api` proxy, validates the `{ data }`
 * envelope against a shared Zod schema and returns `data`. Credentials travel only in
 * HTTP-only cookies; state-changing requests carry the CSRF header.
 */
export async function apiRequest<TSchema extends z.ZodType>(
  path: string,
  schema: TSchema,
  options: RequestOptions = {},
): Promise<z.infer<TSchema>> {
  const response = await sendWithRefresh(path, options);
  if (!response.ok) throw await toApiError(response);
  const envelope = dataEnvelope(schema).parse(await response.json()) as { data: z.infer<TSchema> };
  return envelope.data;
}

/** For paginated collections: `{ data, meta.pagination }`. */
export async function apiPage<TItem extends z.ZodType>(
  path: string,
  itemSchema: TItem,
  options: RequestOptions = {},
): Promise<{ items: z.infer<TItem>[]; pagination: PaginationMeta }> {
  const response = await sendWithRefresh(path, options);
  if (!response.ok) throw await toApiError(response);
  const page = pageEnvelope(itemSchema).parse(await response.json());
  return { items: page.data, pagination: page.meta.pagination };
}

/** For endpoints that answer 204 No Content. */
export async function apiSend(path: string, options: RequestOptions = {}): Promise<void> {
  const response = await sendWithRefresh(path, options);
  if (!response.ok) throw await toApiError(response);
}

/** Human-readable message for any thrown value, for form banners and toasts. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "RATE_LIMITED")
      return "Too many attempts. Please wait a moment and try again.";
    if (error.code === "CSRF_INVALID")
      return "Your session token is out of date. Reload the page and try again.";
    return error.message;
  }
  return "Something went wrong. Check your connection and try again.";
}
