import Link from "next/link";

import { smoothPath } from "@/components/charts/smooth-path";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/features/analytics/components/icons";
import { cx } from "@/lib/cx";

import { STAT_HEADERS, statCells, type BoardEntry } from "../lib/columns";
import type { BoardName } from "../lib/filters";
import { flagOf } from "../lib/player";
import { TitleChip } from "./hero";

/** Columns per board: the stats shown (by index into `statCells`) and whether Δ and trend are. */
const LAYOUT: Record<BoardName, { stats: number[]; change: boolean; template: string }> = {
  speed: {
    stats: [0, 1],
    change: true,
    template:
      "grid-cols-[3rem_minmax(0,1fr)_4.5rem] sm:grid-cols-[3.5rem_minmax(0,1.6fr)_5rem_5.5rem_3.5rem_8.5rem_5.5rem]",
  },
  races: {
    stats: [0, 1, 2, 4],
    change: false,
    template:
      "grid-cols-[3rem_minmax(0,1fr)_4.5rem] sm:grid-cols-[3.5rem_minmax(0,1.6fr)_4.5rem_4.5rem_5rem_5rem_8.5rem]",
  },
  rating: {
    stats: [0, 1, 2],
    change: false,
    template:
      "grid-cols-[3rem_minmax(0,1fr)_4.5rem] sm:grid-cols-[3.5rem_minmax(0,1.6fr)_5rem_5rem_4.5rem_8.5rem]",
  },
};

function RankMark({ rank }: { rank: number }) {
  if (rank > 3) return <span className="font-semibold text-fg-muted tabular-nums">{rank}</span>;
  return (
    <span className="lb-medal relative grid size-9 place-items-center" data-place={rank}>
      <Icon name="laurel" className="absolute inset-0 size-9" />
      <span className="text-sm font-extrabold text-fg">{rank}</span>
    </span>
  );
}

export function Change({ value }: { value: number | null }) {
  if (value === null) return <span className="text-xs font-semibold text-(--gold-3)">new</span>;
  if (value === 0) return <span className="text-fg-muted">–</span>;
  return (
    <span
      className={cx(
        "inline-flex items-center text-xs font-bold tabular-nums",
        value > 0 ? "text-(--lb-up)" : "text-(--lb-down)",
      )}
      aria-label={value > 0 ? `Up ${String(value)}` : `Down ${String(-value)}`}
    >
      <Icon name={value > 0 ? "up" : "down"} className="size-3.5" />
      {value > 0 ? "+" : "−"}
      {Math.abs(value)}
    </span>
  );
}

/** A player's recent speeds as a small line. */
export function Trend({ values }: { values: readonly number[] }) {
  if (values.length < 2) return <span className="text-xs text-fg-subtle">–</span>;
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const points = values.map((value, index) => ({
    x: 2 + (index / (values.length - 1)) * 76,
    y: 22 - ((value - min) / span) * 18,
  }));
  const rising = (values.at(-1) ?? 0) >= (values[0] ?? 0);
  return (
    <svg
      viewBox="0 0 80 24"
      className={cx("h-6 w-20", rising ? "text-(--gold-2)" : "text-accent")}
      role="img"
      aria-label={`Recent speeds ${values.map((value) => value.toFixed(0)).join(", ")}`}
    >
      <path d={smoothPath(points)} fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx={points.at(-1)?.x} cy={points.at(-1)?.y} r="2.5" fill="currentColor" />
    </svg>
  );
}

function Row({ entry, board, mine }: { entry: BoardEntry; board: BoardName; mine: boolean }) {
  const cells = statCells(entry);
  const layout = LAYOUT[board];
  const [main, ...rest] = layout.stats.map((index) => cells[index] ?? "–");
  return (
    <div
      role="row"
      className={cx("lb-row grid items-center gap-2 px-2 py-2 sm:px-3", layout.template)}
      data-place={entry.rank <= 3 ? entry.rank : undefined}
      data-mine={mine ? "" : undefined}
    >
      <span role="cell" className="grid place-items-center">
        <RankMark rank={entry.rank} />
      </span>
      <span role="cell" className="min-w-0">
        <Link
          href={`/u/${entry.username}`}
          className="inline-flex max-w-full min-w-0 items-center gap-3 font-semibold hover:text-accent"
        >
          <Avatar name={entry.displayName} url={entry.avatarUrl} size="md" />
          <span className="truncate">{entry.displayName}</span>
          <span aria-hidden="true">{flagOf(entry.countryCode)}</span>
        </Link>
      </span>
      <span role="cell" className="text-end font-bold tabular-nums sm:text-center">
        {main}
      </span>
      {rest.map((cell, index) => (
        <span
          key={index}
          role="cell"
          className="hidden text-center text-fg-muted tabular-nums sm:block"
        >
          {cell}
        </span>
      ))}
      {layout.change && (
        <span role="cell" className="hidden text-center sm:block">
          <Change value={"change" in entry ? entry.change : null} />
        </span>
      )}
      <span role="cell" className="hidden sm:block">
        <TitleChip level={entry.level} />
      </span>
      {board === "speed" && (
        <span role="cell" className="hidden items-center justify-end gap-2 sm:flex">
          {mine ? (
            <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-accent-fg">
              You
            </span>
          ) : (
            <Trend values={"recent" in entry ? entry.recent : []} />
          )}
        </span>
      )}
    </div>
  );
}

/** One page of a board, with the viewer's own row pinned below when it is off the page. */
export function BoardTable({
  board,
  entries,
  me,
}: {
  board: BoardName;
  entries: readonly BoardEntry[];
  me: BoardEntry | null;
}) {
  const meOnPage = me !== null && entries.some((entry) => entry.rank === me.rank);
  const headers = STAT_HEADERS[board];
  const layout = LAYOUT[board];
  const [main, ...rest] = layout.stats.map((index) => headers[index] ?? "");
  return (
    <div role="table" aria-label="Rankings" className="lb-card flex flex-col gap-1 p-2 sm:p-3">
      <div
        role="row"
        className={cx(
          "grid items-center gap-2 px-2 pb-2 text-xs font-medium text-fg-muted sm:px-3",
          layout.template,
        )}
      >
        <span role="columnheader" className="text-center">
          #
        </span>
        <span role="columnheader">Player</span>
        <span role="columnheader" className="text-end sm:text-center">
          {main}
        </span>
        {rest.map((header) => (
          <span key={header} role="columnheader" className="hidden text-center sm:block">
            {header}
          </span>
        ))}
        {layout.change && (
          <span
            role="columnheader"
            className="hidden text-center sm:block"
            title="Places since yesterday"
          >
            Δ
          </span>
        )}
        <span role="columnheader" className="hidden sm:block">
          Title
        </span>
        {board === "speed" && (
          <span role="columnheader" className="hidden text-end sm:block">
            Trend
          </span>
        )}
      </div>
      {entries.map((entry) => (
        <Row key={entry.username} entry={entry} board={board} mine={me?.rank === entry.rank} />
      ))}
      {me && !meOnPage && (
        <>
          <div aria-hidden="true" className="mx-4 my-1 border-t-2 border-dashed border-border" />
          <Row entry={me} board={board} mine />
        </>
      )}
    </div>
  );
}

/** Placeholder rows while a board loads. */
export function BoardTableSkeleton() {
  return (
    <div aria-hidden="true" className="lb-card flex flex-col gap-1 p-3">
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="flex items-center gap-4 px-3 py-3">
          <span className="size-7 animate-pulse rounded-full bg-surface-muted" />
          <span className="size-10 animate-pulse rounded-full bg-surface-muted" />
          <span className="h-3 w-40 animate-pulse rounded bg-surface-muted" />
          <span className="ms-auto h-3 w-14 animate-pulse rounded bg-surface-muted" />
        </div>
      ))}
    </div>
  );
}
