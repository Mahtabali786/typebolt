"use client";

import { achievementDefinition, type SpeedEntry } from "@typinglab/shared";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

import { Avatar } from "@/components/ui/avatar";
import { useMyAchievements } from "@/features/achievements/api";
import { RewardArt } from "@/features/achievements/components/reward-art";
import { Icon, type IconName } from "@/features/analytics/components/icons";
import { useAuth } from "@/features/auth/api";
import { useWeeklyTournament } from "@/features/tournaments/api";

import { flagOf } from "../lib/player";

function Panel({
  title,
  icon,
  href,
  children,
}: {
  title: string;
  icon?: IconName;
  href?: string;
  children: ReactNode;
}) {
  return (
    <section className="lb-card flex flex-col gap-3 p-4">
      <header className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-base font-bold">
          {title}
          {icon && <Icon name={icon} className="size-4 text-(--gold-2)" filled />}
        </h2>
        {href && (
          <Link
            href={href}
            className="inline-flex items-center gap-1 text-xs font-medium text-fg-muted hover:text-fg"
          >
            See all
            <Icon name="arrow" className="size-3.5" />
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}

/** The players who climbed most on the board on show. */
export function RisingStars({ risers }: { risers: readonly SpeedEntry[] | null }) {
  return (
    <Panel title="Rising Stars" icon="sparkle">
      {risers === null ? (
        <p className="text-xs text-fg-muted">Climbers show on the speed boards.</p>
      ) : risers.length === 0 ? (
        <p className="text-xs text-fg-muted">Nobody has moved up since yesterday. Be the first!</p>
      ) : (
        <ul className="grid grid-cols-3 gap-2">
          {risers.map((entry) => (
            <li key={entry.username}>
              <Link
                href={`/u/${entry.username}`}
                className="flex flex-col items-center gap-1 rounded-xl p-1 text-center hover:bg-surface-muted/60"
              >
                <span className="relative rounded-full bg-linear-to-br from-accent to-(--gold-2) p-[3px]">
                  <span className="block rounded-full bg-surface p-0.5">
                    <Avatar name={entry.displayName} url={entry.avatarUrl} size="md" />
                  </span>
                  <span className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full bg-(--lb-up) text-white">
                    <Icon name="up" className="size-3" />
                  </span>
                </span>
                <span className="w-full truncate text-xs font-semibold">
                  {entry.displayName} {flagOf(entry.countryCode)}
                </span>
                <span className="text-xs font-bold text-(--lb-up) tabular-nums">
                  +{entry.change ?? 0}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** The viewer's latest unlocked achievements. */
export function YourAchievements() {
  const { isAuthenticated } = useAuth();
  const achievements = useMyAchievements();
  if (!isAuthenticated) return null;
  const latest = (achievements.data ?? [])
    .filter((item) => item.unlockedAt !== null)
    .sort((a, b) => (b.unlockedAt ?? "").localeCompare(a.unlockedAt ?? ""))
    .slice(0, 5);
  return (
    <Panel title="Your Achievements" href="/achievements">
      {latest.length === 0 ? (
        <p className="text-xs text-fg-muted">Finish tests and races to earn your first trophy.</p>
      ) : (
        <ul className="flex justify-between gap-1">
          {latest.map((item) => {
            const def = achievementDefinition(item.code);
            return (
              <li key={item.code} title={item.name}>
                {def ? (
                  <RewardArt art={def} group={def.group} size={48} />
                ) : (
                  <Icon name="trophy" className="size-10 text-(--gold-2)" />
                )}
                <span className="sr-only">{item.name}</span>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

/** "4d 12h 30m" until a moment (recomputed every minute). */
function useCountdown(iso: string | undefined): string | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 60_000);
    return () => {
      window.clearInterval(timer);
    };
  }, []);
  if (!iso) return null;
  const left = Math.max(0, Date.parse(iso) - now);
  const minutes = Math.floor(left / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  return `${days > 0 ? `${String(days)}d ` : ""}${String(hours)}h ${String(minutes % 60)}m`;
}

/** This week's tournament: when it starts and a way in. */
export function UpcomingChallenge() {
  const tournament = useWeeklyTournament();
  const data = tournament.data;
  const countdown = useCountdown(data?.startsAt);
  if (!data) return null;
  const live = data.status === "IN_PROGRESS";
  return (
    <section className="lb-promo flex items-center gap-3 p-4">
      <Icon name="trophy" className="size-10 shrink-0 text-(--gold-2)" filled />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-fg-muted">
          <Icon name="calendar" className="size-3.5" />
          {live ? "Live now" : "Upcoming challenge"}
        </p>
        <p className="truncate text-sm font-bold">{data.name}</p>
        <p className="text-xs text-fg-muted">
          {live
            ? `${String(data.registered.length)} players racing`
            : data.status === "REGISTRATION"
              ? `Starts in ${countdown ?? "–"} · ${String(data.registered.length)}/${String(data.maxPlayers)}`
              : "Next cup opens soon"}
        </p>
      </div>
      <Link href={`/tournaments/${data.slug}`} className="lb-cta shrink-0 px-3 py-2 text-xs">
        {live ? "Watch" : data.joined ? "View" : "Join now"}
      </Link>
    </section>
  );
}
