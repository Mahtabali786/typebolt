import { describe, expect, it, vi } from "vitest";

import { ApiError } from "./api-client";
import { isTransient, withRetry } from "./retry";

const apiError = (status: number) => new ApiError(status, "BAD_REQUEST", "x");
const noSleep = () => Promise.resolve();

describe("withRetry", () => {
  it("retries transient failures until one succeeds", async () => {
    const request = vi
      .fn<(attempt: number) => Promise<string>>()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockRejectedValueOnce(apiError(503))
      .mockResolvedValue("ok");
    await expect(withRetry(request, { sleep: noSleep })).resolves.toBe("ok");
    expect(request.mock.calls.map(([attempt]) => attempt)).toEqual([0, 1, 2]);
  });

  it("gives up after the last delay", async () => {
    const request = vi.fn(() => Promise.reject(new TypeError("Failed to fetch")));
    await expect(withRetry(request, { delays: [1, 1], sleep: noSleep })).rejects.toThrow(
      "Failed to fetch",
    );
    expect(request).toHaveBeenCalledTimes(3);
  });

  it("doesn't retry client errors", async () => {
    const request = vi.fn(() => Promise.reject(apiError(409)));
    await expect(withRetry(request, { sleep: noSleep })).rejects.toBeInstanceOf(ApiError);
    expect(request).toHaveBeenCalledTimes(1);
  });
});

describe("isTransient", () => {
  it("covers network errors, 5xx and 429 only", () => {
    expect(isTransient(new TypeError("Failed to fetch"))).toBe(true);
    expect(isTransient(apiError(502))).toBe(true);
    expect(isTransient(apiError(429))).toBe(true);
    expect(isTransient(apiError(422))).toBe(false);
    expect(isTransient(new Error("other"))).toBe(false);
  });
});
