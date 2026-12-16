"use client";

import { levelInfo, RANKS } from "@typinglab/shared";
import Link from "next/link";

import { Avatar } from "@/components/ui/avatar";
import { useMyAchievements, useProgression } from "@/features/achievements/api";
import { Icon } from "@/features/analytics/components/icons";
import { useAuth } from "@/features/auth/api";
import { cx } from "@/lib/cx";

import { usePersonalRankings } from "../api";
import type { BoardEntry } from "../lib/columns";
import { flagOf, titleOf, topShare } from "../lib/player";
import { Trophy } from "./trophy";

/** "145.8 WPM · 98.7%", "12 wins · 75%", "1640 · Gold": the podium's one line. */
export function summaryOf(entry: BoardEntry): string {
  if ("wpm" in entry) return `${entry.wpm.toFixed(1)} WPM · ${entry.accuracy.toFixed(1)}%`;
  if ("wins" in entry)
    return `${String(entry.wins)} ${entry.wins === 1 ? "win" : "wins"} · ${entry.winRate.toFixed(0)}%`;
  return `${String(entry.rating)} · ${entry.tier}`;
}

export function TitleChip({ level, className }: { level: number; className?: string }) {
  const title = titleOf(level);
  return (
    <span className={cx("lb-title-chip", className)} data-rank={title.id}>
      <Icon
        name={title.id === "grandmaster" ? "crown" : title.id === "master" ? "sparkle" : "star"}
        className="size-3.5"
        filled
      />
      {title.name}
    </span>
  );
}

function Plinth({ entry, place }: { entry: BoardEntry | undefined; place: 1 | 2 | 3 }) {
  const first = place === 1;
  return (
    <div
      className={cx("lb-plinth w-full px-3 pb-4", first ? "z-10 pt-0" : "mt-10 pt-0")}
      data-place={place}
    >
      <div className={cx("-mt-16 flex flex-col items-center", first && "-mt-20")}>
        <Trophy place={place} size={first ? 112 : 84} />
        <div className="lb-ring -mt-6">
          <div className="rounded-full bg-surface p-0.5">
            <Avatar
              name={entry?.displayName ?? "?"}
              url={entry?.avatarUrl ?? null}
              size={first ? "lg" : "md"}
            />
          </div>
        </div>
        <span className="lb-place -mt-3">{place}</span>
      </div>
      {entry ? (
        <Link
          href={`/u/${entry.username}`}
          className="mt-2 flex max-w-full flex-col items-center text-center hover:opacity-90"
        >
          <span
            className={cx(
              "flex max-w-full flex-wrap items-center justify-center gap-x-1.5 font-bold break-all",
              first ? "text-sm sm:text-lg" : "text-xs sm:text-sm",
            )}
          >
            <span>{entry.displayName}</span>
            <span aria-hidden="true">{flagOf(entry.countryCode)}</span>
          </span>
          <span
            className={cx(
              "text-fg-muted tabular-nums",
              first ? "text-sm font-semibold" : "text-xs",
            )}
          >
            {summaryOf(entry)}
          </span>
          <TitleChip level={entry.level} className="mt-2" />
        </Link>
      ) : (
        <p className="mt-3 text-center text-xs text-fg-muted">Open spot</p>
      )}
    </div>
  );
}

/** The top three on their plinths: second, first, third. */
function Podium({ top }: { top: readonly BoardEntry[] }) {
  return (
    <ol
      aria-label="Top three"
      className="grid grid-cols-3 items-end gap-2 pt-20 sm:gap-4 lg:w-[30rem] xl:w-[34rem]"
    >
      <li className="order-2">
        <Plinth entry={top[0]} place={1} />
      </li>
      <li className="order-1">
        <Plinth entry={top[1]} place={2} />
      </li>
      <li className="order-3">
        <Plinth entry={top[2]} place={3} />
      </li>
    </ol>
  );
}

/** The viewer's standing on this board and on their way to the next rank. */
function YourPosition({ me, total }: { me: BoardEntry | null; total: number }) {
  const { user } = useAuth();
  const progression = useProgression();
  const achievements = useMyAchievements();
  const rankings = usePersonalRankings();
  if (!user) {
    return (
      <aside className="lb-card flex flex-col items-start gap-3 p-5">
        <p className="text-sm font-semibold text-fg-muted">Your Position</p>
        <p className="text-xl font-bold">Get on the board</p>
        <p className="text-sm text-fg-muted">
          Sign in and finish a verified test to see your rank, climb and earn titles.
        </p>
        <Link href="/login?next=/leaderboards" className="lb-cta px-4 py-2 text-sm">
          Sign in
        </Link>
      </aside>
    );
  }
  const level = levelInfo(progression.data?.xp ?? 0);
  const nextRank = RANKS[RANKS.findIndex((rank) => rank.id === level.rank) + 1];
  const unlocked = achievements.data?.filter((item) => item.unlockedAt !== null).length;
  const best = Math.max(
    0,
    ...(rankings.data ?? []).filter((r) => r.unit === "wpm").map((r) => r.value ?? 0),
  );
  const change = me && "change" in me ? me.change : null;
  return (
    <aside className="lb-card flex flex-col gap-4 p-5" aria-label="Your position">
      <div className="flex items-center gap-4">
        <div className="relative shrink-0">
          <Icon
            name="crown"
            className="absolute -top-3 left-1/2 size-6 -translate-x-1/2 text-accent"
            filled
          />
          <div className="rounded-full bg-linear-to-br from-(--lb-hi-1) via-(--lb-hi-2) to-(--lb-hi-3) p-[3px]">
            <div className="rounded-full bg-surface p-0.5">
              <Avatar name={user.displayName} url={user.avatarUrl} size="lg" />
            </div>
          </div>
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-fg-muted">Your Position</p>
          <p className="flex items-baseline gap-2">
            <span className="text-4xl font-extrabold tracking-tight tabular-nums">
              {me ? `#${String(me.rank)}` : "–"}
            </span>
            {change !== null && change !== 0 && (
              <span
                className={cx(
                  "inline-flex items-center text-sm font-bold tabular-nums",
                  change > 0 ? "text-(--lb-up)" : "text-(--lb-down)",
                )}
              >
                <Icon name={change > 0 ? "up" : "down"} className="size-4" />
                {change > 0 ? "+" : "−"}
                {Math.abs(change)}
              </span>
            )}
          </p>
          <p className="text-sm font-medium text-fg-muted tabular-nums">
            {me ? summaryOf(me) : "Not ranked on this board yet"}
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <p className="flex justify-between text-xs">
          <span className="font-semibold">
            {nextRank ? `Next rank: ${nextRank.name}` : `${level.label}: top rank`}
          </span>
          <span className="text-fg-muted tabular-nums">
            {level.levelSpan === null
              ? `${String(level.xp)} XP`
              : `${String(level.intoLevel)} / ${String(level.levelSpan)} XP`}
          </span>
        </p>
        <div
          className="lb-xp"
          role="progressbar"
          aria-label={`Progress to level ${String(level.level + 1)}`}
          aria-valuenow={Math.round(level.progress * 100)}
        >
          <span style={{ width: `${String(Math.round(level.progress * 100))}%` }} />
        </div>
      </div>
      <dl className="grid grid-cols-3 divide-x divide-border/70 border-t border-border/70 pt-3 text-center">
        {[
          { icon: "globe" as const, label: "Top", value: me ? topShare(me.rank, total) : "–" },
          { icon: "trophy" as const, label: "Trophies", value: unlocked ?? "–" },
          { icon: "bolt" as const, label: "Best", value: best > 0 ? best.toFixed(1) : "–" },
        ].map((stat) => (
          <div key={stat.label} className="flex flex-col items-center gap-0.5 px-1">
            <Icon name={stat.icon} className="size-5 text-accent" filled={stat.icon !== "globe"} />
            <dt className="text-[11px] text-fg-muted">{stat.label}</dt>
            <dd className="text-sm font-bold tabular-nums">{stat.value}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}

/** The arena: title, the podium of the board on show and the viewer's own position. */
export function Hero({
  top,
  me,
  total,
}: {
  top: readonly BoardEntry[];
  me: BoardEntry | null;
  total: number;
}) {
  return (
    // Title and podium side by side from large screens, your position on its own row below
    // (the page is too narrow for three columns without the title running into the podium).
    <section className="lb-stage grid gap-8 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
      <div className="flex min-w-0 flex-col items-start gap-4">
        <span className="lb-badge">
          <Icon name="crown" className="size-4 text-accent" filled />
          Competitive Arena
        </span>
        {/* Scales with the screen so the title always fits its column. */}
        <h1 className="text-[clamp(2.25rem,4.4vw,3.75rem)] leading-tight font-black tracking-tight italic">
          <span className="lb-title">Leaderboard</span>
        </h1>
        <div>
          <p className="text-xl font-bold">Compete. Improve. Rise to the top!</p>
          <p className="mt-1 max-w-sm text-sm text-fg-muted">
            Show your typing skills, climb the ranks and become a true TypeBolt champion.
          </p>
        </div>
        <Link
          href="/analytics"
          className="inline-flex items-center gap-2 rounded-xl border border-(--tl-accent) bg-accent/15 px-4 py-2.5 text-sm font-semibold hover:bg-accent/25"
        >
          <Icon name="bars" className="size-4" />
          View your stats
          <Icon name="arrow" className="size-4" />
        </Link>
      </div>
      <Podium top={top} />
      <div className="lg:col-span-2">
        <YourPosition me={me} total={total} />
      </div>
    </section>
  );
}
