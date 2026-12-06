import { describe, expect, it } from "vitest";

import { dateRangeFilter, definedOnly, inFilter } from "./filters.js";

describe("dateRangeFilter", () => {
  const from = new Date("2026-12-01T00:00:00Z");
  const to = new Date("2026-12-06T00:00:00Z");

  it("returns undefined without bounds", () => {
    expect(dateRangeFilter({})).toBeUndefined();
  });

  it("includes only the bounds that are present", () => {
    expect(dateRangeFilter({ from })).toEqual({ gte: from });
    expect(dateRangeFilter({ to })).toEqual({ lte: to });
    expect(dateRangeFilter({ from, to })).toEqual({ gte: from, lte: to });
  });
});

describe("inFilter", () => {
  it("builds an IN filter only for non-empty lists", () => {
    expect(inFilter(["A", "B"])).toEqual({ in: ["A", "B"] });
    expect(inFilter([])).toBeUndefined();
    expect(inFilter(undefined)).toBeUndefined();
  });
});

describe("definedOnly", () => {
  it("drops undefined but keeps null, false and 0", () => {
    expect(definedOnly({ a: undefined, b: null, c: false, d: 0 })).toEqual({
      b: null,
      c: false,
      d: 0,
    });
  });
});
