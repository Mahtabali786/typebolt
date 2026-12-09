"use client";

import { configKeyFor, type TestSetup } from "@typinglab/shared";

import { usePersonalBests } from "@/features/analytics/api";
import { useTestPreferencesStore } from "@/stores/test-preferences-store";

/**
 * The personal-best WPM the pace caret runs at for this setup: the account's best when
 * signed in, or this browser's best, whichever is higher. Null: no best yet (or custom text,
 * which has nothing to compare with), so there is no pace caret.
 */
export function usePaceBest(setup: TestSetup, signedIn: boolean): number | null {
  const key = configKeyFor(setup);
  const local = useTestPreferencesStore((state) => (key ? state.bests[key] : undefined));
  const account = usePersonalBests({ enabled: signedIn && key !== null });
  if (!key) return null;
  const remote = account.data?.find((best) => best.configKey === key)?.wpm;
  const best = Math.max(local ?? 0, remote ?? 0);
  return best > 0 ? best : null;
}
