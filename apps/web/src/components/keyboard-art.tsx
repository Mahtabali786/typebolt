import { cx } from "@/lib/cx";

const ROWS = ["qwertyuiop", "asdfghjkl;", "zxcvbnm,./"] as const;
/** Keys drawn as "learned" in the decorative board (the home-row focus of the course). */
const HIGHLIGHTED = new Set(["f", "j", "d", "k"]);

/** Static, decorative Grid Board used on marketing and auth screens. */
export function KeyboardArt() {
  return (
    <div
      aria-hidden="true"
      className="inline-flex flex-col gap-1.5 rounded-xl border border-border bg-surface p-3"
    >
      {ROWS.map((row, rowIndex) => (
        <div key={row} className="flex gap-1.5" style={{ paddingLeft: `${rowIndex * 14}px` }}>
          {Array.from(row, (key) => (
            <span
              key={key}
              className={cx(
                "flex size-9 items-center justify-center rounded-md font-mono text-xs",
                HIGHLIGHTED.has(key)
                  ? "bg-accent text-accent-fg"
                  : "bg-surface-muted text-fg-muted",
              )}
            >
              {key}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
