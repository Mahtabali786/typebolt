"use client";

import type { Champion, ChampionPeriod } from "@typinglab/shared";
import Link from "next/link";

import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/features/analytics/components/icons";
import { errorMessage } from "@/lib/api-client";
import { cx } from "@/lib/cx";

import { useChampions } from "../api";
import { flagOf } from "../lib/player";
import { TitleChip } from "./hero";

/** "Dec 16", with the year only when it isn't this one. */
const when = (iso: string) => {
  const date = new Date(iso);
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    ...(date.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }),
  });
};

/**
 * One champion: avatar, name and what they hold on top (each on one line, the name given
 * the full width), the speed and rank along the bottom.
 */
function ChampionCard({
  champion,
  place,
  caption,
}: {
  champion: Champion;
  place?: number;
  caption?: string;
}) {
  const label = `${caption ?? champion.label} · ${when(champion.at)}`;
  return (
    <Link
      href={`/u/${champion.username}`}
      className="lb-card flex min-w-0 flex-col gap-3 p-4 transition-transform hover:-translate-y-0.5"
    >
      <span className="flex min-w-0 items-center gap-3">
        <span className="relative shrink-0">
          <span
            className={cx(
              "block rounded-full p-[3px]",
              place === 2
                ? "bg-linear-to-br from-(--silver-1) to-(--silver-3)"
                : place === 3
                  ? "bg-linear-to-br from-(--bronze-1) to-(--bronze-3)"
                  : place === 1
                    ? "bg-linear-to-br from-(--gold-1) to-(--gold-3)"
                    : // Record holders on a wall: the theme's ring, not a podium medal.
                      "bg-linear-to-br from-(--lb-hi-1) to-(--lb-hi-3)",
            )}
          >
            <span className="block rounded-full bg-surface p-0.5">
              <Avatar name={champion.displayName} url={champion.avatarUrl} size="md" />
            </span>
          </span>
          {place === 1 && (
            <Icon
              name="crown"
              className="absolute -top-3 left-1/2 size-5 -translate-x-1/2 text-(--gold-2)"
              filled
            />
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex min-w-0 items-center gap-1.5 font-bold">
            <span className="truncate" title={champion.displayName}>
              {champion.displayName}
            </span>
            <span aria-hidden="true" className="shrink-0">
              {flagOf(champion.countryCode)}
            </span>
          </span>
          <span className="truncate text-xs text-fg-muted" title={label}>
            {label}
          </span>
        </span>
      </span>
      <span className="flex items-center justify-between gap-2 border-t border-border pt-3">
        {champion.wpm !== null ? (
          <span className="text-xl font-extrabold tabular-nums">
            {champion.wpm.toFixed(1)}
            <span className="ms-1 text-xs font-semibold text-fg-muted">WPM</span>
          </span>
        ) : (
          <span />
        )}
        <TitleChip level={champion.level} />
      </span>
    </Link>
  );
}

const PERIOD_NAME: Record<ChampionPeriod, { now: string; last: string }> = {
  day: { now: "Today's leaders", last: "Yesterday's champion" },
  week: { now: "This week's leaders", last: "Last week's champion" },
  month: { now: "This month's leaders", last: "Last month's champion" },
};

/** The period's leaders so far and the last period's champion, above that period's board. */
export function PeriodChampions({ period }: { period: ChampionPeriod }) {
  const champions = useChampions();
  const data = champions.data?.periods.find((item) => item.period === period);
  if (!data) return null;
  return (
    <div className="grid gap-3 2xl:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-bold">
          {PERIOD_NAME[period].now}
          <span className="ms-2 text-xs font-normal text-fg-muted">60 s · English</span>
        </h2>
        {data.leaders.length === 0 ? (
          <p className="lb-card p-4 text-sm text-fg-muted">
            No verified 60-second tests yet. Take the crown!
          </p>
        ) : (
          <div className="grid gap-2 md:grid-cols-2 2xl:grid-cols-3">
            {data.leaders.map((champion, index) => (
              <ChampionCard key={champion.username} champion={champion} place={index + 1} />
            ))}
          </div>
        )}
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-bold">{PERIOD_NAME[period].last}</h2>
        {data.previous ? (
          <ChampionCard champion={data.previous} place={1} />
        ) : (
          <p className="lb-card p-4 text-sm text-fg-muted">No champion was crowned.</p>
        )}
      </section>
    </div>
  );
}

/** Tournament winners or the all-time record holders, as a wall of champions. */
export function ChampionWall({ kind }: { kind: "competition" | "hall" }) {
  const champions = useChampions();
  if (champions.isPending) {
    return (
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="lb-card h-20 animate-pulse" />
        ))}
      </div>
    );
  }
  if (champions.error) return <Alert tone="error">{errorMessage(champions.error)}</Alert>;
  const list = kind === "hall" ? champions.data.hallOfFame : champions.data.tournaments;
  return (
    <section className="flex flex-col gap-3">
      <p className="text-sm text-fg-muted">
        {kind === "hall"
          ? "The all-time record holder of every English speed board."
          : "Winners of the latest weekly cups, newest first."}
      </p>
      {list.length === 0 ? (
        <div className="lb-card px-6 py-12 text-center">
          <Icon name="laurel" className="mx-auto size-10 text-accent" />
          <p className="mt-2 font-semibold">No champions yet</p>
          <p className="mt-1 text-sm text-fg-muted">
            {kind === "hall"
              ? "Finish a verified test to set the first record."
              : "Join the weekly cup to become its first champion."}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((champion, index) => (
            <ChampionCard
              key={`${champion.label}-${String(index)}`}
              champion={champion}
              caption={kind === "hall" ? `${champion.label} record` : champion.label}
            />
          ))}
        </div>
      )}
    </section>
  );
}
