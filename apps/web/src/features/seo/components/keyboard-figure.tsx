import {
  FINGER_TINT,
  fingerAt,
  LAYOUT_ROWS,
  type Finger,
} from "@/features/typing/lib/keyboard-layouts";

/** A key of the drawn keyboard, in key widths. */
export interface FigureKey {
  id: string;
  label: string;
  x: number;
  row: number;
  width: number;
  finger: Finger;
}

/** How a key is drawn: quiet (the default), lit in the accent, or in its finger's colour. */
export type KeyTone = "quiet" | "lit" | "finger";

const KEY = 44;
const GAP = 4;

/** What stands left of each row's characters, and right of them, on a US keyboard. */
const EDGES = [
  { left: null, right: ["Backspace", 2] },
  { left: ["Tab", 1.5], right: null },
  { left: ["Caps", 1.75], right: ["Enter", 2.25] },
  { left: ["Shift", 2.25], right: ["Shift", 2.75] },
] as const;

const KEYS: readonly FigureKey[] = [
  ...LAYOUT_ROWS["qwerty-us"].base.flatMap((characters, row) => {
    const edge = EDGES[row];
    const start = edge?.left?.[1] ?? 0;
    const keys: FigureKey[] = Array.from(characters).map((label, column) => ({
      id: label,
      label: label.toUpperCase(),
      x: start + column,
      row,
      // The backslash is half a key wider, which makes the top row 15 wide too.
      width: label === "\\" ? 1.5 : 1,
      finger: fingerAt({ row, column }),
    }));
    if (edge?.left) {
      const [label, width] = edge.left;
      keys.unshift({ id: `${label}-left`, label, x: 0, row, width, finger: "left-pinky" });
    }
    if (edge?.right) {
      const [label, width] = edge.right;
      keys.push({ id: `${label}-right`, label, x: 15 - width, row, width, finger: "right-pinky" });
    }
    return keys;
  }),
  { id: "space", label: "Space", x: 4, row: 4, width: 6.5, finger: "thumb" },
];

interface Props {
  /** What the drawing shows, for people who can't see it. */
  label: string;
  tone: (key: FigureKey) => KeyTone;
  /** Print the names of the quiet keys too. */
  allLabels?: boolean;
}

/** A US keyboard drawn in the theme's colours, for the guides. Static: no script. */
export function KeyboardFigure({ label, tone, allLabels = false }: Props) {
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`-2 -2 ${String(15 * KEY)} ${String(5 * KEY)}`}
      className="block h-auto w-full"
    >
      {KEYS.map((key) => {
        const look = tone(key);
        const x = key.x * KEY;
        const y = key.row * KEY;
        const width = key.width * KEY - GAP;
        const centre = x + width / 2;
        const ink =
          look === "finger"
            ? "#2c2c2a"
            : look === "lit"
              ? "var(--tl-accent-fg)"
              : "var(--tl-fg-muted)";
        return (
          <g key={key.id}>
            <rect
              x={x}
              y={y}
              width={width}
              height={KEY - GAP}
              rx={7}
              fill={
                look === "finger"
                  ? FINGER_TINT[key.finger]
                  : look === "lit"
                    ? "var(--tl-accent)"
                    : "var(--tl-surface-muted)"
              }
              stroke={look === "quiet" ? "var(--tl-fg-subtle)" : "none"}
              strokeOpacity={0.55}
            />
            {(allLabels || look !== "quiet") && (
              <text
                x={centre}
                y={y + (KEY - GAP) / 2}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={key.label.length > 1 ? 14 : 21}
                fontWeight={600}
                fill={ink}
              >
                {key.label}
              </text>
            )}
            {(allLabels || look !== "quiet") && (key.id === "f" || key.id === "j") && (
              <rect x={centre - 7} y={y + 33} width={14} height={3} rx={1.5} fill={ink} />
            )}
          </g>
        );
      })}
    </svg>
  );
}
