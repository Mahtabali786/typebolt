/**
 * Smooth motion for other racers' carets. Their progress arrives about twice a second, a
 * little irregularly; moving the caret only when an update lands makes it stop and lurch.
 * Instead each caret runs on continuously at the racer's own speed (measured from the
 * updates), a little ahead of the last known position, so the next update finds it about
 * where the typist is. It catches up smoothly when behind, eases to a stop when a typist
 * pauses, and never runs far ahead of what they actually typed.
 */
export interface GlideTrack {
  /** Characters typed, as last reported. */
  target: number;
  /** Where the caret is drawn (fractional: part way to the next character). */
  shown: number;
  /** Estimated typing speed, characters per second. */
  speed: number;
  /** When the target last moved (ms, same clock as the `now` passed in). */
  updatedAt: number;
}

export const GLIDE = {
  /** How far ahead of the last report the caret may run, in seconds of typing. */
  leadSeconds: 0.6,
  /** Behind the target: the gap closes over about this long, on top of the racer's speed. */
  catchUpSeconds: 0.45,
  /** No new progress for this long: the racer has paused; stop at what they typed. */
  stalledAfterMs: 1400,
  /** Faster than any typist (about 480 wpm): a measured speed is capped here. */
  maxCharsPerSecond: 40,
  /** A report this far behind the caret (corrections, a resync) moves it back. */
  snapBackChars: 4,
  /** How much each new measurement moves the speed estimate (0–1). */
  smoothing: 0.45,
} as const;

/** Characters per second from net wpm (five characters a word). */
export const charsPerSecond = (wpm: number): number => (Math.max(0, wpm) * 5) / 60;

/** A new progress report for a racer. Returns the updated track. */
export function updateTarget(
  track: GlideTrack | undefined,
  target: number,
  now: number,
  wpmHint = 0,
): GlideTrack {
  if (!track) {
    return { target, shown: target, speed: charsPerSecond(wpmHint), updatedAt: now };
  }
  if (target === track.target) return track;
  const elapsed = Math.max(0.1, (now - track.updatedAt) / 1000);
  const observed = Math.min(
    GLIDE.maxCharsPerSecond,
    Math.max(0, (target - track.target) / elapsed),
  );
  const speed =
    track.speed > 0 ? track.speed + (observed - track.speed) * GLIDE.smoothing : observed;
  const shown = target < track.shown - GLIDE.snapBackChars ? target : track.shown;
  return { target, shown, speed, updatedAt: now };
}

/** Moves a caret on by `seconds` of animation. */
export function stepGlide(track: GlideTrack, now: number, seconds: number): GlideTrack {
  const stalled = now - track.updatedAt > GLIDE.stalledAfterMs;
  const limit = stalled ? track.target : track.target + track.speed * GLIDE.leadSeconds;
  let rate: number;
  if (track.shown < track.target) {
    rate = track.speed + (track.target - track.shown) / GLIDE.catchUpSeconds;
  } else {
    // Ahead of the report: slow down the closer it gets to how far it may lead.
    const room = limit - track.shown;
    const span = Math.max(0.5, track.speed * GLIDE.leadSeconds);
    rate = room <= 0 ? 0 : Math.max(track.speed, 1) * Math.min(1, room / span);
  }
  const moved = track.shown + rate * seconds;
  // Never past the lead limit, never backwards (a pause just stops it).
  const shown = Math.max(track.shown, Math.min(moved, Math.max(limit, track.shown)));
  return shown === track.shown ? track : { ...track, shown };
}
