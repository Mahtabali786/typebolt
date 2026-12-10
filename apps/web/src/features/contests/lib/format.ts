const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** A compact span: "45s", "16m", "3h", "2d" (rounded down, as a list column). */
export function shortSpan(ms: number): string {
  const span = Math.max(0, ms);
  if (span < MINUTE) return `${String(Math.floor(span / 1000))}s`;
  if (span < HOUR) return `${String(Math.floor(span / MINUTE))}m`;
  if (span < DAY) return `${String(Math.floor(span / HOUR))}h`;
  return `${String(Math.floor(span / DAY))}d`;
}

/** A live countdown: "23:59:58", or "2d 03:04:05" beyond a day. */
export function countdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(total / 86_400);
  const hours = Math.floor((total % 86_400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const clock = [hours, minutes, seconds].map((part) => String(part).padStart(2, "0")).join(":");
  return days > 0 ? `${String(days)}d ${clock}` : clock;
}

/** "1 day", "3 days", "7 days". */
export function durationLabel(hours: number): string {
  const days = Math.round(hours / 24);
  return days === 1 ? "1 day" : `${String(days)} days`;
}
