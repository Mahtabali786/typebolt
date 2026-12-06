import type { PaginationMeta } from "@typinglab/shared";
import type { Response } from "express";

/** A page of items; serialised as `{ data: items, meta: { pagination } }`. */
export class Page<T> {
  constructor(
    readonly items: T[],
    readonly pagination: PaginationMeta,
  ) {}
}

/**
 * Writes a handler result using the API response convention:
 * `undefined` → 204, `Page` → `{ data, meta }`, anything else → `{ data }`.
 */
export function sendResult(res: Response, result: unknown, status: number): void {
  if (result === undefined) {
    res.status(204).end();
    return;
  }
  if (result instanceof Page) {
    res.status(status).json({ data: result.items, meta: { pagination: result.pagination } });
    return;
  }
  res.status(status).json({ data: result });
}
