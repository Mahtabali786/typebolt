import Link from "next/link";

import { Avatar } from "@/components/ui/avatar";
import { cx } from "@/lib/cx";

import { STAT_HEADERS, statCells, type BoardEntry } from "../lib/columns";
import type { BoardName } from "../lib/filters";

function Row({ entry, mine }: { entry: BoardEntry; mine: boolean }) {
  return (
    <tr className={cx(mine && "bg-accent-soft/60")}>
      <td className="py-2 pe-3 text-end font-semibold tabular-nums">{entry.rank}</td>
      <td className="py-2">
        <Link
          href={`/u/${entry.username}`}
          className="inline-flex items-center gap-2 font-medium hover:text-accent"
        >
          <Avatar name={entry.displayName} url={entry.avatarUrl} size="sm" />
          <span>
            {entry.displayName}
            {mine && <span className="ms-1.5 text-xs text-accent">(you)</span>}
          </span>
        </Link>
      </td>
      {statCells(entry).map((cell, index) => (
        <td key={index} className="py-2 text-end tabular-nums">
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
  return (
    <table className="w-full text-sm">
      <thead className="text-xs text-fg-muted">
        <tr>
          <th className="w-12 py-2 pe-3 text-end font-medium">#</th>
          <th className="py-2 text-start font-medium">Player</th>
          {STAT_HEADERS[board].map((header) => (
            <th key={header} className="py-2 text-end font-medium">
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {entries.map((entry) => (
          <Row key={entry.username} entry={entry} mine={me?.rank === entry.rank} />
        ))}
      </tbody>
      {me && !meOnPage && (
        <tfoot className="border-t-2 border-border">
          <Row entry={me} mine />
        </tfoot>
      )}
    </table>
  );
}
