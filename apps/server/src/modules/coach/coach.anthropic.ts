import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { coachAdviceSchema, PRACTICE_MODES, type CoachSummary } from "@typinglab/shared";

import { CoachProviderError, type CoachGeneration, type CoachProvider } from "./coach.provider.js";

/**
 * The stable instructions. The summary goes in the user turn; nothing user-written ever
 * reaches the prompt (the summary holds numbers, single keys and server-written findings).
 */
const SYSTEM_PROMPT = `You are the typing coach in TypingLab, a typing practice platform.

You receive a JSON summary of one user's recent, verified typing statistics, computed by the platform. Write coaching advice from it.

How to coach:
- Base every statement on the summary. The numbers in it are verified and final: quote them as given, and never recalculate, estimate, adjust or invent scores, rankings or competition results.
- Be specific: name the weak keys, letter pairs and error patterns from the summary.
- Recommend practice using only these practice modes: ${PRACTICE_MODES.join(", ")}. Each plan day and exercise names one of them; the platform generates the actual drill text.
- Keep the plan realistic: 5 to 7 days, 5 to 20 minutes a day.
- If the summary has few tests or few findings, say so briefly and keep the advice general.
- Tone: warm, direct and encouraging, without exaggeration. Plain language; no markdown.
- The assessment is two or three sentences. Keep each other item to one or two sentences.`;

export class AnthropicCoachProvider implements CoachProvider {
  readonly id = "anthropic";
  readonly model: string;
  private readonly apiKey: string | undefined;
  private readonly timeoutMs: number;
  private client: Anthropic | null = null;

  constructor(options: { model: string; apiKey: string | undefined; timeoutMs: number }) {
    this.model = options.model;
    this.apiKey = options.apiKey;
    this.timeoutMs = options.timeoutMs;
  }

  /**
   * Created on first use, so a missing credential surfaces as a failed request (and a
   * rules-coach fallback) rather than a server that won't start. Without an explicit key
   * the SDK resolves credentials itself (ANTHROPIC_API_KEY or an `ant auth login` profile).
   */
  private getClient(): Anthropic {
    this.client ??= new Anthropic({
      ...(this.apiKey && { apiKey: this.apiKey }),
      timeout: this.timeoutMs,
      maxRetries: 1,
    });
    return this.client;
  }

  async generate(summary: CoachSummary): Promise<CoachGeneration> {
    const response = await this.getClient().beta.messages.parse({
      model: this.model,
      max_tokens: 8000,
      // If the model declines, the API retries on a fallback model within the same call.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(coachAdviceSchema) },
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: `Typing summary:\n${JSON.stringify(summary, null, 2)}` }],
    });

    if (response.stop_reason !== "end_turn") {
      throw new CoachProviderError(
        `The model stopped early (${String(response.stop_reason)})`,
        String(response.stop_reason),
      );
    }
    // Re-validated even though the SDK parsed it: the schema's limits are the contract.
    const advice = coachAdviceSchema.safeParse(response.parsed_output);
    if (!advice.success) {
      throw new CoachProviderError("The model's advice did not match the schema", "invalid");
    }
    return {
      advice: advice.data,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      },
    };
  }
}
