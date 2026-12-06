import type { PaginationMeta, PaginationQuery, Sort, SortDirection } from "@typinglab/shared";

import { Page } from "./response.js";

/** Offset pagination → Prisma `skip` / `take`. */
export function toSkipTake({ page, pageSize }: PaginationQuery): { skip: number; take: number } {
  return { skip: (page - 1) * pageSize, take: pageSize };
}

export function buildPaginationMeta(totalItems: number, query: PaginationQuery): PaginationMeta {
  return {
    page: query.page,
    pageSize: query.pageSize,
    totalItems,
    totalPages: Math.ceil(totalItems / query.pageSize),
  };
}

export function toPage<T>(items: T[], totalItems: number, query: PaginationQuery): Page<T> {
  return new Page(items, buildPaginationMeta(totalItems, query));
}

/**
 * Maps a whitelisted API sort onto a Prisma `orderBy`, appending a unique tiebreaker so
 * pages are deterministic when many rows share the sort value.
 */
export function toOrderBy<F extends string, O>(
  sort: Sort<F>,
  columns: Record<F, (direction: SortDirection) => O>,
  tiebreaker: (direction: SortDirection) => O,
): O[] {
  return [columns[sort.field](sort.direction), tiebreaker(sort.direction)];
}
