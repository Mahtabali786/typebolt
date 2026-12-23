import { describe, expect, it } from "vitest";

import { clock, shortTime } from "./clock";

describe("clock", () => {
  it("reads a minute or more as m:ss, an hour or more as h:mm:ss", () => {
    expect(clock(60)).toBe("1:00");
    expect(clock(120)).toBe("2:00");
    expect(clock(75)).toBe("1:15");
    expect(clock(600)).toBe("10:00");
    expect(clock(3600)).toBe("1:00:00");
    expect(clock(3725)).toBe("1:02:05");
  });

  it("keeps times under a minute in seconds", () => {
    expect(shortTime(45)).toBe("45s");
    expect(shortTime(12.34, { decimals: 1 })).toBe("12.3s");
    expect(shortTime(30, { unit: " s" })).toBe("30 s");
    expect(shortTime(59.96, { decimals: 1 })).toBe("1:00");
    expect(shortTime(120)).toBe("2:00");
  });
});
