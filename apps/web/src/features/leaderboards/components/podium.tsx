import Link from "next/link";

import { Avatar } from "@/components/ui/avatar";
import { cx } from "@/lib/cx";

import { headline, type BoardEntry } from "../lib/columns";
import { MEDAL, RankBadge } from "./medal";

/** The top three, second–first–third, the winner raised in the middle. */
export function Podium({
  entries,
  meRank,
}: {
  entries: readonly BoardEntry[];
  meRank: number | null;
}) {
  const [first, second, third] = entries;
  if (!first) return null;
  const order = [second, first, third].filter((entry): entry is BoardEntry => entry !== undefined);
  return (
    <ol aria-label="Top three" className="grid items-end gap-3 sm:grid-cols-3">
      {order.map((entry) => {
        const rank = entry.rank as 1 | 2 | 3;
        const stat = headline(entry);
        const top = rank === 1;
        return (
          <li
            key={entry.username}
            className={cx(
              "relative flex flex-col items-center gap-2 overflow-hidden rounded-2xl bg-surface px-4 text-center shadow-sm ring-1 ring-border/60",
              "bg-linear-to-b to-transparent",
              MEDAL[rank].soft,
              // The winner stands taller, and comes first on narrow screens.
              top ? "order-first pt-8 pb-7 sm:order-none" : "pt-5 pb-5",
            )}
          >
            <RankBadge rank={rank} className="absolute top-3 left-3" />
            <Link href={`/u/${entry.username}`} className="group flex flex-col items-center gap-2">
              <span
                className={cx("rounded-full p-0.5 ring-2", MEDAL[rank].ring, !top && "scale-90")}
              >
                <Avatar name={entry.displayName} url={entry.avatarUrl} size="lg" />
              </span>
              <span className="max-w-full truncate font-semibold group-hover:text-accent">
                {entry.displayName}
                {meRank === entry.rank && <span className="ms-1.5 text-xs text-accent">(you)</span>}
              </span>
            </Link>
            <p className="leading-none">
              <span className={cx("font-bold tabular-nums", top ? "text-4xl" : "text-3xl")}>
                {stat.value}
              </span>{" "}
              <span className="text-sm text-fg-muted">{stat.unit}</span>
            </p>
            <p className="text-xs text-fg-muted tabular-nums">{stat.detail}</p>
          </li>
        );
      })}
    </ol>
  );
}
