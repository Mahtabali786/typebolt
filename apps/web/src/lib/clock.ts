/**
 * Times as a clock: a minute or more reads as m:ss (2 minutes is "2:00", 75 seconds "1:15"),
 * an hour or more as h:mm:ss. Shorter times stay in seconds.
 */
export function clock(totalSeconds: number): string {
  const total = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, "0");
  return hours > 0
    ? `${String(hours)}:${String(minutes).padStart(2, "0")}:${seconds}`
    : `${String(minutes)}:${seconds}`;
}

/**
 * A time in seconds under a minute ("45s", with `decimals` places and `unit`), on the clock
 * from a minute up ("2:00").
 */
export function shortTime(totalSeconds: number, { decimals = 0, unit = "s" } = {}): string {
  const shown = Number(totalSeconds.toFixed(decimals));
  return shown < 60 ? `${shown.toFixed(decimals)}${unit}` : clock(totalSeconds);
}
