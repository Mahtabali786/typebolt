import { describe, expect, it } from "vitest";

import { countdown, durationLabel, shortSpan } from "./format";

describe("competition formatting", () => {
  it("shortens spans to their largest unit", () => {
    expect(shortSpan(-5)).toBe("0s");
    expect(shortSpan(45_000)).toBe("45s");
    expect(shortSpan(16 * 60_000 + 59_000)).toBe("16m");
    expect(shortSpan(3 * 3_600_000 + 1)).toBe("3h");
    expect(shortSpan(50 * 3_600_000)).toBe("2d");
  });

  it("counts down in clock form, with days beyond a day", () => {
    expect(countdown(0)).toBe("00:00:00");
    expect(countdown(86_399_000)).toBe("23:59:59");
    expect(countdown(2 * 86_400_000 + 3_661_000)).toBe("2d 01:01:01");
  });

  it("names the durations", () => {
    expect(durationLabel(24)).toBe("1 day");
    expect(durationLabel(72)).toBe("3 days");
    expect(durationLabel(168)).toBe("7 days");
  });
});
