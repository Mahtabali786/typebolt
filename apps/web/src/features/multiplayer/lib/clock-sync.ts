import type { TimeSyncPong } from "@typinglab/shared";

export interface ClockSample {
  /** Estimated `serverTime - clientTime` in ms. */
  offsetMs: number;
  /** Round-trip time of the ping in ms. */
  rttMs: number;
}

/** Builds a sample from one ping/pong exchange, assuming symmetric network latency. */
export function toClockSample(pong: TimeSyncPong, clientReceivedAt: number): ClockSample {
  const rttMs = Math.max(0, clientReceivedAt - pong.clientSentAt);
  return { rttMs, offsetMs: pong.serverTime + rttMs / 2 - clientReceivedAt };
}

/**
 * NTP-style estimate: the sample with the lowest round trip has the least
 * queueing noise, so its offset is the most trustworthy.
 */
export function bestClockSample(samples: readonly ClockSample[]): ClockSample | undefined {
  return samples.reduce<ClockSample | undefined>(
    (best, sample) => (best === undefined || sample.rttMs < best.rttMs ? sample : best),
    undefined,
  );
}
