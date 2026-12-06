"use client";

import { useCallback, useState } from "react";
import type { z } from "zod";

import { ApiError, errorMessage } from "@/lib/api-client";

type Fields<S extends z.ZodType> = Record<Extract<keyof z.input<S>, string>, string>;

/**
 * Form state validated by the same shared Zod schema the API uses, so client and server
 * rules cannot drift. Server field errors (422/409) are mapped back onto the fields;
 * anything else becomes a form-level message.
 */
export function useZodForm<S extends z.ZodType>(schema: S, initial: Fields<S>) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const setField = useCallback((name: keyof Fields<S> & string, value: string) => {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setFormError(null);
  }, []);

  /** Returns parsed output, or `undefined` after showing the first issue per field. */
  const validate = useCallback((): z.output<S> | undefined => {
    const result = schema.safeParse(values);
    if (result.success) {
      setErrors({});
      return result.data;
    }
    const next: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const field = String(issue.path[0] ?? "");
      if (field && !(field in next)) next[field] = issue.message;
    }
    setErrors(next);
    return undefined;
  }, [schema, values]);

  const applyServerError = useCallback((error: unknown) => {
    const fieldErrors = error instanceof ApiError ? error.fieldErrors() : {};
    setErrors(fieldErrors);
    setFormError(Object.keys(fieldErrors).length > 0 ? null : errorMessage(error));
  }, []);

  return {
    values,
    errors,
    formError,
    setField,
    setValues,
    validate,
    applyServerError,
    setFormError,
  };
}
