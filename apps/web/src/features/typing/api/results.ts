"use client";

import { useCallback } from "react";

import {
  importedGuestTestsSchema,
  issuedTestSchema,
  sharedResultSchema,
  submittedTestSchema,
  type EngineEvent,
  type GuestTestUpload,
  type ImportedGuestTests,
  type IssuedTest,
  type SubmittedTest,
  type TestSetup,
} from "@typinglab/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiRequest, apiSend } from "@/lib/api-client";

/** Analytics caches are refreshed after a result is saved. */
export const analyticsRoot = ["analytics"] as const;

export function issueTest(setup: TestSetup, seed: number): Promise<IssuedTest> {
  return apiRequest("/tests", issuedTestSchema, { method: "POST", body: { setup, seed } });
}

export function submitTest(
  attemptId: string,
  events: readonly EngineEvent[],
  flags: readonly string[],
): Promise<SubmittedTest> {
  return apiRequest(`/tests/${attemptId}/submit`, submittedTestSchema, {
    method: "POST",
    body: { events, flags },
  });
}

/** Moves tests typed before signing up into the account. */
export function importGuestTests(tests: GuestTestUpload[]): Promise<ImportedGuestTests> {
  return apiRequest("/tests/import", importedGuestTestsSchema, { method: "POST", body: { tests } });
}

export function useShareResult() {
  return useMutation({
    mutationFn: (attemptId: string) =>
      apiRequest(`/tests/${attemptId}/share`, sharedResultSchema, { method: "POST" }),
  });
}

export function useUnshareResult() {
  return useMutation({
    mutationFn: (attemptId: string) => apiSend(`/tests/${attemptId}/share`, { method: "DELETE" }),
  });
}

/** Invalidates every analytics query (new data after a saved result). */
export function useInvalidateAnalytics() {
  const queryClient = useQueryClient();
  return useCallback(
    () => queryClient.invalidateQueries({ queryKey: analyticsRoot }),
    [queryClient],
  );
}
