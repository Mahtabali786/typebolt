/**
 * Only same-site relative paths are allowed as post-login destinations, so a crafted
 * `?next=` link cannot bounce a user to another site (open redirect).
 */
export function safeNextPath(
  value: string | null | undefined,
  fallback = "/settings/profile",
): string {
  if (!value?.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}
