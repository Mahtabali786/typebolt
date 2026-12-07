import type { CoachAdvice, CoachSummary } from "@typinglab/shared";

import type { Env } from "../../config/env.js";
import { AnthropicCoachProvider } from "./coach.anthropic.js";

/**
 * A source of AI coaching advice. Providers receive only the privacy-conscious summary and
 * must return advice that validates against `coachAdviceSchema`; anything else is treated
 * as a failure and the rules coach answers instead. Adding a provider means implementing
 * this interface and adding a case to `createCoachProvider`.
 */
export interface CoachProvider {
  /** Stored with each report, e.g. "anthropic". */
  readonly id: string;
  readonly model: string;
  generate(summary: CoachSummary): Promise<CoachGeneration>;
}

export interface CoachGeneration {
  advice: CoachAdvice;
  usage: { inputTokens: number | null; outputTokens: number | null };
}

/** A provider answered, but not with usable advice (refusal, truncation, invalid output). */
export class CoachProviderError extends Error {
  constructor(
    message: string,
    readonly reason: string,
  ) {
    super(message);
    this.name = "CoachProviderError";
  }
}

/** The configured provider, or null when the AI coach is disabled. */
export function createCoachProvider(env: Env): CoachProvider | null {
  switch (env.AI_COACH_PROVIDER) {
    case "none":
      return null;
    case "anthropic":
      return new AnthropicCoachProvider({
        model: env.AI_COACH_MODEL,
        apiKey: env.ANTHROPIC_API_KEY,
        timeoutMs: env.AI_COACH_TIMEOUT_MS,
      });
  }
}
