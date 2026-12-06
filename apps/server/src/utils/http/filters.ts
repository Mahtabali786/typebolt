/** Helpers that turn parsed query filters into Prisma `where` fragments. */

export interface DateRange {
  from?: Date | undefined;
  to?: Date | undefined;
}

/** `{ gte, lte }` for the bounds that are present, or `undefined` when neither is. */
export function dateRangeFilter({ from, to }: DateRange): { gte?: Date; lte?: Date } | undefined {
  if (!from && !to) return undefined;
  return { ...(from && { gte: from }), ...(to && { lte: to }) };
}

/** `{ in: values }` for a non-empty list, otherwise `undefined` (no filtering). */
export function inFilter<T>(values: readonly T[] | undefined): { in: T[] } | undefined {
  return values && values.length > 0 ? { in: [...values] } : undefined;
}

/**
 * Drops `undefined` properties. Prisma's generated filter types are not `| undefined`,
 * so with `exactOptionalPropertyTypes` optional filters must be omitted, not set to undefined.
 */
export function definedOnly<T extends Record<string, unknown>>(
  value: T,
): { [K in keyof T]?: Exclude<T[K], undefined> } {
  return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as {
    [K in keyof T]?: Exclude<T[K], undefined>;
  };
}
