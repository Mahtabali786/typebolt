import {
  PRACTICE_MODE_INFO,
  type CoachAdvice,
  type CoachSummary,
  type FindingKind,
  type PracticeMode,
} from "@typinglab/shared";

/**
 * The built-in coach: deterministic advice from the same summary an AI provider would get.
 * It is always available, so the platform never depends on an AI key, and it is the
 * fallback whenever the AI coach is disabled, over its limit or fails.
 */

const MIN_TESTS = 3;

const RECOMMENDATION: Record<FindingKind, string> = {
  "weak-keys":
    "Drill your weak keys for a few minutes before a session. Slow down on them deliberately until the movement feels automatic.",
  "weak-combinations":
    "Practise the letter pairs you stumble on as a unit: type the pair repeatedly at an even pace, then in words.",
  "declining-accuracy":
    "Your accuracy has dipped recently. Take a few tests at a deliberately slower pace and aim for clean runs.",
  "low-accuracy":
    "Prioritise accuracy over speed for now: a correction costs more time than typing carefully in the first place.",
  "inconsistent-speed":
    "Aim for an even rhythm. Typing at a pace you can hold for the whole test beats bursts followed by pauses.",
  capitalization:
    "Use the opposite hand's Shift key for capitals and practise text with capital letters.",
  punctuation:
    "Mix punctuated text into your practice; keep your fingers on the home row while reaching for marks.",
  numbers: "Practise the number row in context, with numbers mixed into ordinary text.",
  "difficult-words":
    "Type the words you often get wrong a few times each, slowly at first, until they come out right without thinking.",
  stamina:
    "Build up to longer tests: add a few minutes at a steady pace rather than racing short tests.",
  "ready-for-speed":
    "Your accuracy is solid. Push the pace a little beyond comfortable in short bursts, then consolidate.",
};

function assessment(summary: CoachSummary): string {
  const { averages, tests, trend } = summary;
  if (tests < MIN_TESTS || averages.wpm === null || averages.accuracy === null) {
    return "There isn't enough data yet for a full assessment. Complete a few typing tests while signed in and your coach will have more to go on.";
  }
  const pace = `You average ${averages.wpm.toFixed(0)} wpm at ${averages.accuracy.toFixed(1)}% accuracy over your last ${String(tests)} tests.`;
  const direction = {
    improving: `Your speed is improving by about ${(trend.wpmPerWeek ?? 0).toFixed(1)} wpm a week.`,
    declining: "Your speed has dipped recently, which is normal from time to time.",
    steady: "Your speed has been steady.",
    "insufficient-data": "",
  }[trend.direction];
  const main = summary.findings[0];
  const focus = main
    ? ` The main thing to work on: ${main.detail.charAt(0).toLowerCase()}${main.detail.slice(1)}`
    : "";
  return `${pace} ${direction}${focus}`.replace(/\s+/g, " ").trim();
}

function modesFor(summary: CoachSummary): PracticeMode[] {
  const modes = [...new Set(summary.findings.map((finding) => finding.mode))];
  return modes.length > 0 ? modes.slice(0, 3) : ["accuracy", "speed"];
}

export function rulesAdvice(summary: CoachSummary): CoachAdvice {
  const modes = modesFor(summary);
  const enoughData = summary.tests >= MIN_TESTS;

  const weaknesses = summary.findings.slice(0, 4).map((finding) => ({
    title: PRACTICE_MODE_INFO[finding.mode].title,
    detail: finding.detail,
  }));

  const recommendations = [
    ...new Set(summary.findings.map((finding) => RECOMMENDATION[finding.kind])),
  ].slice(0, 4);
  if (recommendations.length === 0) {
    recommendations.push(
      enoughData
        ? "Keep a short daily habit: one focused drill and one regular test."
        : "Take three or four typing tests to give the coach something to work with.",
    );
  }

  // A week: rotate the recommended modes with the daily drill in between.
  const rotation: PracticeMode[] = [...modes, "daily"];
  const plan = Array.from({ length: 5 }, (_, index) => {
    const mode = rotation[index % rotation.length] ?? "daily";
    return {
      day: index + 1,
      focus: PRACTICE_MODE_INFO[mode].title,
      mode,
      minutes: mode === "stamina" ? 15 : 10,
    };
  });

  const exercises = modes.map((mode) => ({
    mode,
    title: PRACTICE_MODE_INFO[mode].title,
    reason:
      summary.findings.find((finding) => finding.mode === mode)?.detail ??
      PRACTICE_MODE_INFO[mode].description,
  }));

  const encouragement =
    summary.trend.direction === "improving"
      ? "You're on an upward trend — consistent, focused practice is clearly paying off. Keep it going."
      : "Progress in typing comes from short, regular practice. A few focused minutes a day add up quickly.";

  return {
    assessment: assessment(summary),
    weaknesses,
    recommendations,
    plan,
    exercises,
    encouragement,
  };
}
