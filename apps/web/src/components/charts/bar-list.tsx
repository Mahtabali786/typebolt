import { cx } from "@/lib/cx";

export interface BarListItem {
  id: string;
  label: string;
  /** Bar length relative to the largest value in the list. */
  value: number;
  /** Text shown at the end of the row (the value in its unit). */
  display: string;
  hint?: string;
}

/**
 * A ranked list with proportional bars: the simplest honest form for "which keys / pairs /
 * words cost the most". Labels and values are text; colour only reinforces them.
 */
export function BarList({
  items,
  tone = "accent",
  empty,
  monoLabels = true,
}: {
  items: readonly BarListItem[];
  tone?: "accent" | "error" | "warning" | "success";
  empty: string;
  monoLabels?: boolean;
}) {
  if (items.length === 0) return <p className="text-sm text-fg-muted">{empty}</p>;
  const max = Math.max(...items.map((item) => item.value), Number.EPSILON);
  const bar = {
    accent: "bg-accent",
    error: "bg-error",
    warning: "bg-warning",
    success: "bg-success",
  }[tone];
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((item) => (
        <li
          key={item.id}
          className="grid grid-cols-[minmax(3rem,auto)_1fr_auto] items-center gap-3 text-sm"
          title={item.hint}
        >
          <span className={cx("truncate", monoLabels && "font-mono font-semibold")}>
            {item.label}
          </span>
          <span className="h-1.5 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
            <span
              className={cx("block h-full rounded-full", bar)}
              style={{
                width: `${String(item.value > 0 ? Math.max(2, (item.value / max) * 100) : 0)}%`,
              }}
            />
          </span>
          <span className="text-end text-fg-muted tabular-nums">{item.display}</span>
        </li>
      ))}
    </ul>
  );
}
