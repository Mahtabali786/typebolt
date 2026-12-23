"use client";

import { achievementDefinition, type SpeedEntry } from "@typinglab/shared";
import Link from "next/link";
import type { ReactNode } from "react";

import { Avatar } from "@/components/ui/avatar";
import { useMyAchievements } from "@/features/achievements/api";
import { RewardArt } from "@/features/achievements/components/reward-art";
import { Icon, type IconName } from "@/features/analytics/components/icons";
import { useAuth } from "@/features/auth/api";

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
          {icon && <Icon name={icon} className="size-4 text-accent" filled />}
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
                <span className="relative rounded-full bg-linear-to-br from-(--lb-hi-1) to-(--lb-hi-3) p-[3px]">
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
                  <Icon name="trophy" className="size-10 text-accent" />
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
