import type { ContentResource, ValidationIssue } from "@typinglab/shared";
import type { z } from "zod";

import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../services/database.js";
import { contentCache } from "../../utils/cache.js";
import { HttpError } from "../../utils/http-error.js";

type Tx = Prisma.TransactionClient;
export type WriteVerb = "create" | "update" | "delete";

export interface AuditTarget {
  id: string;
  /** A human label for the log (slug, title or code); never user data. */
  label: string;
}

/**
 * Runs an admin content write: the change and its audit entry commit together, database
 * constraint errors become client errors, and the public content cache is cleared.
 */
export async function writeContent<T>(
  actorId: string,
  resource: ContentResource,
  verb: WriteVerb,
  write: (tx: Tx) => Promise<{ value: T; target: AuditTarget }>,
): Promise<T> {
  try {
    const value = await prisma.$transaction(async (tx) => {
      const { value, target } = await write(tx);
      await tx.adminAuditLog.create({
        data: {
          actorId,
          action: `content.${resource}.${verb}`,
          targetType: resource,
          targetId: target.id,
          metadata: { label: target.label },
        },
      });
      return value;
    });
    contentCache.invalidate();
    return value;
  } catch (error) {
    throw toClientError(error, verb);
  }
}

function toClientError(error: unknown, verb: WriteVerb): unknown {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return error;
  switch (error.code) {
    case "P2002":
      return new HttpError("CONFLICT", "An item with this slug or code already exists");
    case "P2003":
      return verb === "delete"
        ? new HttpError("CONFLICT", "This item is still in use and can't be deleted")
        : new HttpError("VALIDATION_FAILED", "A referenced item does not exist");
    case "P2025":
      return HttpError.notFound("Content item");
    default:
      // A CHECK constraint (e.g. an exam without criteria) or another rule in the database.
      return error.message.includes("violates check constraint")
        ? new HttpError("VALIDATION_FAILED", "The item breaks a content rule")
        : error;
  }
}

/**
 * Applies a PATCH to the stored item and validates the result with the full input schema,
 * so cross-field rules (such as an exam's passage source) hold after partial updates.
 */
export function mergePatch<S extends z.ZodType>(
  schema: S,
  current: z.input<S>,
  patch: Record<string, unknown>,
): z.output<S> {
  const defined = Object.fromEntries(
    Object.entries(patch).filter(([, value]) => value !== undefined),
  );
  const parsed = schema.safeParse({ ...(current as object), ...defined });
  if (parsed.success) return parsed.data;
  const issues: ValidationIssue[] = parsed.error.issues.map((issue) => ({
    path: ["body", ...issue.path.map(String)].join("."),
    message: issue.message,
  }));
  throw new HttpError("VALIDATION_FAILED", "Request validation failed", issues);
}

/** Case-insensitive search on the given columns. */
export function searchFilter(q: string | undefined, columns: readonly string[]) {
  if (!q) return {};
  return {
    OR: columns.map((column) => ({ [column]: { contains: q, mode: "insensitive" as const } })),
  };
}
