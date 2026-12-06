import { describe, expect, it } from "vitest";
import { z } from "zod";

import {
  csvEnum,
  dateRangeQueryShape,
  paginationQuerySchema,
  refineDateRange,
  sortQuery,
} from "./query.js";

describe("paginationQuerySchema", () => {
  it("applies defaults and coerces strings", () => {
    expect(paginationQuerySchema.parse({})).toEqual({ page: 1, pageSize: 20 });
    expect(paginationQuerySchema.parse({ page: "3", pageSize: "50" })).toEqual({
      page: 3,
      pageSize: 50,
    });
  });

  it("rejects out-of-range values", () => {
    expect(paginationQuerySchema.safeParse({ page: "0" }).success).toBe(false);
    expect(paginationQuerySchema.safeParse({ pageSize: "101" }).success).toBe(false);
    expect(paginationQuerySchema.safeParse({ page: "1.5" }).success).toBe(false);
  });
});

describe("sortQuery", () => {
  const sort = sortQuery(["startedAt", "wpm"], "-startedAt");

  it("parses direction prefixes", () => {
    expect(sort.parse("wpm")).toEqual({ field: "wpm", direction: "asc" });
    expect(sort.parse("-wpm")).toEqual({ field: "wpm", direction: "desc" });
  });

  it("uses the default when absent", () => {
    expect(sort.parse(undefined)).toEqual({ field: "startedAt", direction: "desc" });
  });

  it("rejects fields that are not whitelisted", () => {
    expect(sort.safeParse("passwordHash").success).toBe(false);
  });
});

describe("csvEnum", () => {
  const status = csvEnum(["A", "B", "C"]);

  it("accepts comma lists and repeated params, de-duplicating", () => {
    expect(status.parse("A,B")).toEqual(["A", "B"]);
    expect(status.parse(["A", "C,A"])).toEqual(["A", "C"]);
    expect(status.parse(" B , C ")).toEqual(["B", "C"]);
  });

  it("rejects unknown and empty values", () => {
    expect(status.safeParse("A,Z").success).toBe(false);
    expect(status.safeParse("").success).toBe(false);
  });
});

describe("date range", () => {
  const range = z.object(dateRangeQueryShape).superRefine(refineDateRange);

  it("parses dates and date-times", () => {
    const parsed = range.parse({ from: "2026-12-01", to: "2026-12-06T10:00:00Z" });
    expect(parsed.from?.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(parsed.to?.toISOString()).toBe("2026-12-06T10:00:00.000Z");
  });

  it("rejects an inverted range", () => {
    expect(range.safeParse({ from: "2026-12-06", to: "2026-12-01" }).success).toBe(false);
  });
});
