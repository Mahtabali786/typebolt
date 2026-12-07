/** Original English paragraphs and code snippets for the paragraph and code modes. */

export const ENGLISH_PARAGRAPHS = [
  "The first few minutes of practice always feel slow. Your fingers search for keys they found easily yesterday, and the clock seems to run a little faster than usual. Then something settles, and the words start to arrive before you have finished reading them.",
  "A good keyboard habit is built the same way as any other: one small repetition at a time. Keep your wrists relaxed, return to the home row after every reach, and let accuracy lead. Speed is what accuracy looks like after a few weeks.",
  "The library closed at nine, but the reading room stayed quiet long before that. Someone had left a map of the old harbour on the long table, its corners held down by four smooth stones that nobody remembered bringing in.",
  "When the power went out, the street changed character in an instant. Windows that had glowed blue with screens turned orange with candles, and neighbours who usually nodded in passing stood on their steps and talked for an hour.",
  "Most bugs are not mysterious; they are simply hiding in the one place you were sure was fine. Read the error message twice, change one thing at a time, and write down what you tried. The answer is usually smaller than the problem felt.",
  "On the morning of the race, the lake was perfectly still. Twelve small boats waited at the line, their sails loose and their crews quiet, watching a single flag at the end of the pier for the signal to begin.",
  "Bread asks for patience more than skill. Flour, water, salt and time do most of the work, and the baker's job is mainly to stay out of the way: fold the dough gently, wait, and resist the urge to open the oven door.",
  "The new bridge took four years to build and about four minutes to become ordinary. By the end of its first week, nobody looked up at the cables anymore; they just crossed, thinking about lunch, as if it had always been there.",
  "Every map is a set of decisions about what to leave out. A hiking map keeps the contour lines and forgets the shops; a city map keeps the bus routes and forgets the hills. Knowing what a map ignores is half of reading it well.",
  "At the end of a long day, write three lines: one thing that went well, one thing you learned, and one thing you will try tomorrow. It takes a minute, and after a month you have a quiet record of how much you have changed.",
  "Typing quickly is satisfying, but typing calmly is what lasts. Watch the line rather than your hands, breathe out on the long words, and let small mistakes go instead of chasing them. Rhythm beats bursts every time.",
  "The old radio still worked if you were gentle with it. You turned the dial slowly through hiss and static until a voice appeared, faint at first, then suddenly clear, reading the weather for a coast none of us had ever seen.",
] as const;

export const CODE_LANGUAGES = ["typescript", "python", "go"] as const;
export type CodeLanguage = (typeof CODE_LANGUAGES)[number];

export const CODE_SNIPPETS: Record<CodeLanguage, readonly string[]> = {
  typescript: [
    `function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}`,
    `export function groupBy<T>(items: T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const name = key(item);
    groups.set(name, [...(groups.get(name) ?? []), item]);
  }
  return groups;
}`,
    `const average = (scores: number[]): number =>
  scores.length === 0 ? 0 : scores.reduce((sum, score) => sum + score, 0) / scores.length;`,
    `interface Result {
  wpm: number;
  accuracy: number;
}

export function best(results: Result[]): Result | undefined {
  return [...results].sort((a, b) => b.wpm - a.wpm)[0];
}`,
  ],
  python: [
    `def clamp(value, low, high):
    return max(low, min(value, high))`,
    `def word_counts(text):
    counts = {}
    for word in text.lower().split():
        counts[word] = counts.get(word, 0) + 1
    return counts`,
    `class Timer:
    def __init__(self):
        self.elapsed = 0.0

    def add(self, seconds):
        self.elapsed += seconds
        return self.elapsed`,
    `def fizzbuzz(n):
    for i in range(1, n + 1):
        if i % 15 == 0:
            print("FizzBuzz")
        elif i % 3 == 0:
            print("Fizz")
        else:
            print(i)`,
  ],
  go: [
    `func Clamp(v, lo, hi int) int {
	if v < lo {
		return lo
	}
	if v > hi {
		return hi
	}
	return v
}`,
    `func Sum(values []float64) float64 {
	total := 0.0
	for _, v := range values {
		total += v
	}
	return total
}`,
    `type Score struct {
	Name string
	WPM  int
}

func (s Score) String() string {
	return fmt.Sprintf("%s: %d wpm", s.Name, s.WPM)
}`,
  ],
};
