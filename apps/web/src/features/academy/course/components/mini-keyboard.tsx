import type { CourseLesson } from "@typinglab/shared";

const ROWS: { keys: string; offset: number }[] = [
  { keys: "qwertyuiop", offset: 0 },
  { keys: "asdfghjkl;", offset: 3 },
  { keys: "zxcvbnm,./", offset: 7 },
];
const KEY = 10;
const GAP = 2;
const STEP = KEY + GAP;

/**
 * A small keyboard for a lesson card: the lesson's new keys lit, the keys learned before it
 * dimly lit, the rest dark. Lessons that teach no new keys light the keys they practise.
 */
export function MiniKeyboard({ lesson }: { lesson: CourseLesson }) {
  const source = lesson.newKeys.trim() === "" ? (lesson.focus ?? lesson.keys) : lesson.newKeys;
  const lit = new Set(Array.from(source.toLowerCase()));
  const known = new Set(Array.from(lesson.keys.toLowerCase()));
  const width = 10 * STEP + 7 - GAP;
  const height = 4 * STEP - GAP;
  return (
    <svg
      viewBox={`0 0 ${String(width)} ${String(height)}`}
      className="aj-mini-kb"
      aria-hidden="true"
    >
      {ROWS.map((row, rowIndex) =>
        Array.from(row.keys).map((key, index) => (
          <rect
            key={key}
            x={row.offset + index * STEP}
            y={rowIndex * STEP}
            width={KEY}
            height={KEY}
            rx={2}
            className={lit.has(key) ? "aj-k-lit" : known.has(key) ? "aj-k-known" : "aj-k-off"}
          />
        )),
      )}
      <rect
        x={3 * STEP}
        y={3 * STEP}
        width={4 * STEP - GAP}
        height={KEY}
        rx={2}
        className={lit.has(" ") ? "aj-k-lit" : "aj-k-off"}
      />
    </svg>
  );
}
