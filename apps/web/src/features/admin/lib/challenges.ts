import {
  LANGUAGE_CODES,
  type AdminChallenge,
  type ChallengeInput,
  type ChallengePatch,
  type LanguageCode,
} from "@typinglab/shared";

/**
 * The challenge editor's form state and its conversion to API bodies. The form offers the
 * common setups (time or words, a length, language); the server validates the result.
 */
export interface ChallengeForm {
  period: "DAILY" | "WEEKLY";
  startsOn: string;
  title: string;
  description: string;
  language: LanguageCode;
  mode: "time" | "words";
  length: string;
  minWpm: string;
  minAccuracy: string;
  xpReward: string;
}

const tomorrow = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

interface StoredSetup {
  mode?: string;
  seconds?: number;
  wordCount?: number;
  language?: string;
}
interface StoredCriteria {
  minWpm?: number;
  minAccuracy?: number;
}

const asObject = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};

export function emptyChallenge(from?: AdminChallenge): ChallengeForm {
  if (!from) {
    return {
      period: "DAILY",
      startsOn: tomorrow(),
      title: "",
      description: "",
      language: "en",
      mode: "time",
      length: "60",
      minWpm: "40",
      minAccuracy: "95",
      xpReward: "50",
    };
  }
  const setup = asObject(from.setup) as StoredSetup;
  const criteria = asObject(from.criteria) as StoredCriteria;
  const mode = setup.mode === "words" ? "words" : "time";
  return {
    period: from.period,
    startsOn: from.startsOn,
    title: from.title,
    description: from.description,
    language: (LANGUAGE_CODES as readonly string[]).includes(from.languageCode)
      ? (from.languageCode as LanguageCode)
      : "en",
    mode,
    length: String(mode === "time" ? (setup.seconds ?? 60) : (setup.wordCount ?? 25)),
    minWpm: String(criteria.minWpm ?? 0),
    minAccuracy: String(criteria.minAccuracy ?? 90),
    xpReward: String(from.xpReward),
  };
}

export function challengeBody(
  form: ChallengeForm,
  id: string | null,
): { id: null; body: ChallengeInput } | { id: string; body: ChallengePatch } {
  const length = Number(form.length);
  const setup = {
    mode: form.mode,
    language: form.language,
    ...(form.mode === "time" ? { seconds: length } : { wordCount: length }),
  };
  const shared = {
    title: form.title,
    description: form.description,
    languageCode: form.language,
    setup,
    criteria: { minWpm: Number(form.minWpm), minAccuracy: Number(form.minAccuracy) },
    xpReward: Number(form.xpReward),
  };
  return id === null
    ? { id: null, body: { ...shared, period: form.period, startsOn: form.startsOn } }
    : { id, body: shared };
}

/** "Time 60 s · en · 40 wpm at 95%". */
export function describeChallenge(challenge: AdminChallenge): string {
  const setup = asObject(challenge.setup) as StoredSetup;
  const criteria = asObject(challenge.criteria) as StoredCriteria;
  const test =
    setup.mode === "words"
      ? `Words ${String(setup.wordCount ?? "")}`
      : `Time ${String(setup.seconds ?? "")} s`;
  return `${test} · ${challenge.languageCode} · ${String(criteria.minWpm ?? 0)} wpm at ${String(criteria.minAccuracy ?? 0)}%`;
}
