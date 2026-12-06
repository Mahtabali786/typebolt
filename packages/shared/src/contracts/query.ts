import { z } from "zod";

/** Reusable query-string building blocks: pagination, sorting and filters. */

export const PAGE_SIZE_DEFAULT = 20;
export const PAGE_SIZE_MAX = 100;

export const paginationQueryShape = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(PAGE_SIZE_MAX).default(PAGE_SIZE_DEFAULT),
};
export const paginationQuerySchema = z.object(paginationQueryShape);
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export type SortDirection = "asc" | "desc";
export interface Sort<F extends string> {
  field: F;
  direction: SortDirection;
}
export type SortToken<F extends string> = F | `-${F}`;

/**
 * `sort=-startedAt` → { field: "startedAt", direction: "desc" }.
 * Only whitelisted fields are accepted, so a sort can never touch an unindexed or private column.
 */
export function sortQuery<const F extends readonly [string, ...string[]]>(
  fields: F,
  defaultSort: SortToken<F[number]>,
) {
  const tokens = fields.flatMap((field) => [field, `-${field}`]) as [string, ...string[]];
  return z
    .enum(tokens)
    .default(defaultSort)
    .transform((token): Sort<F[number]> =>
      token.startsWith("-")
        ? { field: token.slice(1), direction: "desc" }
        : { field: token, direction: "asc" },
    );
}

/** Accepts `status=A,B` or repeated `status=A&status=B`; yields a de-duplicated array. */
export function csvEnum<const V extends readonly [string, ...string[]]>(values: V) {
  return z.preprocess(
    (raw: unknown) => {
      const values: unknown[] = Array.isArray(raw) ? (raw as unknown[]) : [raw];
      const parts = values
        .flatMap((value): unknown[] => (typeof value === "string" ? value.split(",") : [value]))
        .map((value) => (typeof value === "string" ? value.trim() : value))
        .filter((value) => value !== "");
      return [...new Set(parts)];
    },
    z.array(z.enum(values)).min(1),
  );
}

/** ISO date (`2026-12-01`) or date-time; parsed to a Date. */
export const dateQuery = z
  .union([z.iso.datetime({ offset: true }), z.iso.date()])
  .transform((value) => new Date(value));

export const dateRangeQueryShape = {
  from: dateQuery.optional(),
  to: dateQuery.optional(),
};

/** Attach with `.superRefine(refineDateRange)` to any schema that spreads `dateRangeQueryShape`. */
export function refineDateRange(
  value: { from?: Date | undefined; to?: Date | undefined },
  ctx: z.RefinementCtx,
): void {
  if (value.from && value.to && value.from > value.to) {
    ctx.addIssue({ code: "custom", path: ["from"], message: "`from` must not be after `to`" });
  }
}

export const uuidParam = z.uuid();
export const slugParam = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid slug");
