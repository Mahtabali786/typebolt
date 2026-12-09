import Link from "next/link";

import { Avatar } from "@/components/ui/avatar";
import { cx } from "@/lib/cx";

import { STAT_HEADERS, statCells, type BoardEntry } from "../lib/columns";
import type { BoardName } from "../lib/filters";
import { RankBadge } from "./medal";

function Row({ entry, mine }: { entry: BoardEntry; mine: boolean }) {
  const [main, ...rest] = statCells(entry);
  return (
    <tr
      className={cx(
        "transition-colors hover:bg-surface-muted/60",
        mine && "bg-accent-soft/60 shadow-[inset_3px_0_0_var(--color-accent)] hover:bg-accent-soft",
      )}
    >
      <td className="py-2.5 ps-4 pe-2 text-center">
        <RankBadge rank={entry.rank} />
      </td>
      <td className="py-2.5 pe-3">
        <Link
          href={`/u/${entry.username}`}
          className="inline-flex min-w-0 items-center gap-3 font-medium hover:text-accent"
        >
          <Avatar name={entry.displayName} url={entry.avatarUrl} size="sm" />
          <span className="truncate">
            {entry.displayName}
            {mine && (
              <span className="ms-2 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-accent-fg">
                you
              </span>
            )}
          </span>
        </Link>
      </td>
      <td className="py-2.5 pe-4 text-end text-base font-semibold tabular-nums">{main}</td>
      {rest.map((cell, index) => (
        <td
          key={index}
          className="hidden py-2.5 pe-4 text-end text-fg-muted tabular-nums sm:table-cell"
        >
          {cell}
        </td>
      ))}
    </tr>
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
  const [main, ...rest] = STAT_HEADERS[board];
  return (
    <div className="overflow-hidden rounded-2xl bg-surface shadow-sm ring-1 ring-border/60">
      <table className="w-full text-sm">
        <thead className="bg-surface-muted/60 text-[11px] tracking-wide text-fg-muted uppercase">
          <tr>
            <th scope="col" className="w-16 py-3 ps-4 pe-2 text-center font-medium">
              Rank
            </th>
            <th scope="col" className="py-3 pe-3 text-start font-medium">
              Player
            </th>
            <th scope="col" className="py-3 pe-4 text-end font-medium">
              {main}
            </th>
            {rest.map((header) => (
              <th
                key={header}
                scope="col"
                className="hidden py-3 pe-4 text-end font-medium sm:table-cell"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border/70">
          {entries.map((entry) => (
            <Row key={entry.username} entry={entry} mine={me?.rank === entry.rank} />
          ))}
        </tbody>
        {me && !meOnPage && (
          <tfoot className="border-t-2 border-dashed border-border">
            <Row entry={me} mine />
          </tfoot>
        )}
      </table>
    </div>
  );
}

/** Placeholder rows while a board loads. */
export function BoardTableSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-2xl bg-surface shadow-sm ring-1 ring-border/60"
    >
      <div className="h-10 bg-surface-muted/60" />
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="flex items-center gap-4 border-t border-border/70 px-4 py-3">
          <span className="size-7 animate-pulse rounded-full bg-surface-muted" />
          <span className="size-8 animate-pulse rounded-full bg-surface-muted" />
          <span className="h-3 w-40 animate-pulse rounded bg-surface-muted" />
          <span className="ms-auto h-3 w-14 animate-pulse rounded bg-surface-muted" />
        </div>
      ))}
    </div>
  );
}
