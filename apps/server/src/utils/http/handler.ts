import type { ValidationIssue } from "@typinglab/shared";
import type { Request, RequestHandler, Response } from "express";
import type { z } from "zod";

import { assertAuthenticated } from "../../middleware/authenticate.js";
import type { AuthContext } from "../../types/auth.js";
import { HttpError } from "../http-error.js";
import { sendResult } from "./response.js";

type Location = "params" | "query" | "body";

export interface RouteSpec {
  params?: z.ZodType;
  query?: z.ZodType;
  body?: z.ZodType;
  /** "required" rejects anonymous requests and types `ctx.auth` as non-null. */
  auth?: "required" | "optional";
  /** Success status for non-empty results (default 200). */
  status?: 200 | 201 | 202;
}

type Parsed<T> = T extends z.ZodType ? z.output<T> : undefined;

export interface HandlerContext<S extends RouteSpec> {
  params: Parsed<S["params"]>;
  query: Parsed<S["query"]>;
  body: Parsed<S["body"]>;
  auth: S["auth"] extends "required" ? AuthContext : AuthContext | undefined;
  req: Request;
  res: Response;
}

/** Validates params, query and body together so the client sees every problem at once. */
function parseInput(
  spec: RouteSpec,
  req: Request,
): { params: unknown; query: unknown; body: unknown } {
  const issues: ValidationIssue[] = [];
  const parsePart = (schema: z.ZodType | undefined, value: unknown, location: Location) => {
    if (!schema) return undefined;
    const result = schema.safeParse(value);
    if (result.success) return result.data;
    for (const issue of result.error.issues) {
      issues.push({
        path: [location, ...issue.path.map(String)].join("."),
        message: issue.message,
      });
    }
    return undefined;
  };

  const input = {
    params: parsePart(spec.params, req.params, "params"),
    query: parsePart(spec.query, req.query, "query"),
    body: parsePart(spec.body, req.body, "body"),
  };
  if (issues.length > 0) {
    throw new HttpError("VALIDATION_FAILED", "Request validation failed", issues);
  }
  return input;
}

/**
 * Builds a thin, fully typed controller action:
 * validates params/query/body with the shared Zod schemas, enforces authentication,
 * calls `fn` with the parsed input and writes its return value using the response convention.
 * Controllers therefore contain no parsing, status-code or envelope logic of their own.
 */
export function handle<const S extends RouteSpec>(
  spec: S,
  fn: (ctx: HandlerContext<S>) => unknown,
): RequestHandler {
  return async (req, res) => {
    const auth = spec.auth === "required" ? assertAuthenticated(req) : req.auth;
    const ctx = { ...parseInput(spec, req), auth, req, res } as HandlerContext<S>;

    const result: unknown = await fn(ctx);
    if (!res.headersSent) sendResult(res, result, spec.status ?? 200);
  };
}
