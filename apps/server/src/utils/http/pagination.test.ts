import { describe, expect, it } from "vitest";

import { buildPaginationMeta, toOrderBy, toPage, toSkipTake } from "./pagination.js";
import { Page } from "./response.js";

describe("toSkipTake", () => {
  it("converts page numbers to offsets", () => {
    expect(toSkipTake({ page: 1, pageSize: 20 })).toEqual({ skip: 0, take: 20 });
    expect(toSkipTake({ page: 3, pageSize: 25 })).toEqual({ skip: 50, take: 25 });
  });
});

describe("buildPaginationMeta", () => {
  it("rounds total pages up", () => {
    expect(buildPaginationMeta(41, { page: 2, pageSize: 20 })).toEqual({
      page: 2,
      pageSize: 20,
      totalItems: 41,
      totalPages: 3,
    });
  });

  it("reports zero pages for an empty result", () => {
    expect(buildPaginationMeta(0, { page: 1, pageSize: 20 }).totalPages).toBe(0);
  });
});

describe("toPage", () => {
  it("wraps items and metadata", () => {
    const page = toPage(["a", "b"], 2, { page: 1, pageSize: 10 });
    expect(page).toBeInstanceOf(Page);
    expect(page.items).toEqual(["a", "b"]);
    expect(page.pagination.totalPages).toBe(1);
  });
});

describe("toOrderBy", () => {
  const columns = {
    startedAt: (direction: "asc" | "desc") => ({ startedAt: direction }),
    wpm: (direction: "asc" | "desc") => ({ result: { wpm: direction } }),
  };
  const tiebreaker = (direction: "asc" | "desc") => ({ id: direction });

  it("maps the field and appends a matching tiebreaker", () => {
    expect(
      toOrderBy<"startedAt" | "wpm", object>(
        { field: "wpm", direction: "desc" },
        columns,
        tiebreaker,
      ),
    ).toEqual([{ result: { wpm: "desc" } }, { id: "desc" }]);
  });
});
