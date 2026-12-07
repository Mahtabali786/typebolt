import { API_PREFIX, CSRF_HEADER } from "@typinglab/shared";
import { parseSetCookie } from "cookie";

import { env } from "../config/env.js";
import { COOKIE_NAMES } from "../modules/auth/auth.cookies.js";

interface StoredCookie {
  value: string;
  path: string;
  httpOnly: boolean;
}

interface RequestOptions {
  json?: unknown;
  body?: Buffer;
  headers?: Record<string, string>;
  /** Skip sending the CSRF header (to test the protection). */
  omitCsrf?: boolean;
}

/**
 * A browser-like API client for tests: keeps a cookie jar (honouring Path and deletion),
 * sends the allowed Origin, and echoes the CSRF cookie in the header like the web app does.
 */
export class TestClient {
  readonly jar = new Map<string, StoredCookie>();

  constructor(private readonly baseUrl: string) {}

  cookie(name: string): StoredCookie | undefined {
    return this.jar.get(name);
  }

  /** Fetches a CSRF cookie, as the web app does on first load. */
  async prime(): Promise<this> {
    await this.request("GET", "/auth/session");
    return this;
  }

  async request(method: string, path: string, options: RequestOptions = {}): Promise<Response> {
    const url = new URL(`${API_PREFIX}${path}`, this.baseUrl);
    const headers: Record<string, string> = {
      origin: env.CORS_ORIGINS[0] ?? "",
      ...options.headers,
    };

    const cookies = [...this.jar]
      .filter(([, cookie]) => url.pathname.startsWith(cookie.path))
      .map(([name, cookie]) => `${name}=${cookie.value}`);
    if (cookies.length > 0) headers.cookie = cookies.join("; ");

    const csrf = this.jar.get(COOKIE_NAMES.csrf)?.value;
    if (csrf && method !== "GET" && !options.omitCsrf) headers[CSRF_HEADER] = csrf;

    let body: string | Uint8Array | undefined = options.body
      ? new Uint8Array(options.body)
      : undefined;
    if (options.json !== undefined) {
      headers["content-type"] = "application/json";
      body = JSON.stringify(options.json);
    }

    const response = await fetch(url, { method, headers, ...(body !== undefined && { body }) });
    for (const header of response.headers.getSetCookie()) {
      const cookie = parseSetCookie(header);
      const expired =
        cookie.value === "" ||
        (cookie.expires !== undefined && cookie.expires.getTime() <= Date.now()) ||
        (cookie.maxAge !== undefined && cookie.maxAge <= 0);
      if (expired) this.jar.delete(cookie.name);
      else {
        this.jar.set(cookie.name, {
          value: cookie.value ?? "",
          path: cookie.path ?? "/",
          httpOnly: cookie.httpOnly === true,
        });
      }
    }
    return response;
  }

  get(path: string, options?: RequestOptions) {
    return this.request("GET", path, options);
  }
  post(path: string, json?: unknown, options?: RequestOptions) {
    return this.request("POST", path, { ...options, json: json ?? {} });
  }
  patch(path: string, json: unknown, options?: RequestOptions) {
    return this.request("PATCH", path, { ...options, json });
  }
  delete(path: string, options?: RequestOptions) {
    return this.request("DELETE", path, options);
  }
}
