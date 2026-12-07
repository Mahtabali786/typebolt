import { ApiError } from "./api-client";

/** Whether a failed request may succeed if sent again: network failures, 5xx and 429. */
export function isTransient(error: unknown): boolean {
  if (!(error instanceof ApiError)) return error instanceof TypeError; // fetch: network failure
  return error.status >= 500 || error.status === 429;
}

export interface RetryOptions {
  /** Waits before each retry, in ms; its length is the number of retries. */
  delays?: readonly number[];
  retryable?: (error: unknown) => boolean;
  sleep?: (ms: number) => Promise<void>;
}

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Runs `request`, retrying transient failures after each delay. Only for requests the
 * server treats idempotently. `request` receives the attempt number (0 = first try).
 */
export async function withRetry<T>(
  request: (attempt: number) => Promise<T>,
  {
    delays = [1000, 2000, 4000, 8000, 15000],
    retryable = isTransient,
    sleep = wait,
  }: RetryOptions = {},
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await request(attempt);
    } catch (error) {
      const delay = delays[attempt];
      if (delay === undefined || !retryable(error)) throw error;
      await sleep(delay);
    }
  }
}
