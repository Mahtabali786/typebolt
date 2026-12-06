import { API_PREFIX, CSRF_COOKIE_NAMES } from "@typinglab/shared";

/** Reads the double-submit CSRF token the API sets as a readable cookie. */
export function readCsrfToken(cookieString: string): string | undefined {
  for (const part of cookieString.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    const name = part.slice(0, index).trim();
    if ((CSRF_COOKIE_NAMES as readonly string[]).includes(name)) {
      return decodeURIComponent(part.slice(index + 1).trim());
    }
  }
  return undefined;
}

/** Returns the CSRF token, making one cheap GET first if the cookie is not set yet. */
export async function ensureCsrfToken(): Promise<string | undefined> {
  const existing = readCsrfToken(document.cookie);
  if (existing) return existing;
  await fetch(`${API_PREFIX}/auth/session`, { credentials: "include" });
  return readCsrfToken(document.cookie);
}
