/** "in 2 d 5 h", "in 3 h 10 min", "in 4 min" or "now". */
export function startsIn(at: string, now = Date.now()): string {
  const minutes = Math.floor((Date.parse(at) - now) / 60_000);
  if (minutes <= 0) return "now";
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `in ${String(days)} d ${String(hours % 24)} h`;
  if (hours > 0) return `in ${String(hours)} h ${String(minutes % 60)} min`;
  return `in ${String(minutes)} min`;
}

/** "Saturday 12 December, 18:00" in the viewer's own time zone. */
export function startTime(at: string): string {
  return new Date(at).toLocaleString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
}
