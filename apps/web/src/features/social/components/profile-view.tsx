"use client";

import {
  ACHIEVEMENT_CATALOGUE,
  achievementDefinition,
  levelInfo,
  type ProfileOverview,
} from "@typinglab/shared";
import Link from "next/link";
import { useId, type ReactNode } from "react";

import { smoothPath } from "@/components/charts/smooth-path";
import { Alert } from "@/components/ui/alert";
import { DivisionBadge } from "@/components/ui/division-badge";
import { Spinner } from "@/components/ui/spinner";
import {
  Banner,
  FramedAvatar,
  RankInsignia,
  TitlePlate,
} from "@/features/achievements/components/flair";
import { RewardArt } from "@/features/achievements/components/reward-art";
import { Icon, type IconName } from "@/features/analytics/components/icons";
import { useAuth } from "@/features/auth/api";
import { ApiError, errorMessage } from "@/lib/api-client";
import { cx } from "@/lib/cx";

import { useProfileOverview, usePublicProfile } from "../api";
import { ProfileActions } from "./profile-actions";
import { ProfileRaces } from "./profile-races";
import { ReportForm } from "./report-form";

const dash = "–";
const fixed = (value: number | null, suffix = "") =>
  value === null ? dash : `${value.toFixed(1)}${suffix}`;
const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/** How many medals the achievements grid shows: everything earned, then what's next. */
const MEDAL_SLOTS = 15;

const CARD = "rounded-2xl border border-border bg-surface";

function Section({
  title,
  aside,
  children,
}: {
  title: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** A small trend line in the theme's accent (the stat tile and the shared-result cards). */
function TrendLine({ values, className }: { values: readonly number[]; className?: string }) {
  const id = useId().replaceAll(":", "");
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const line = smoothPath(
    values.map((value, index) => ({
      x: (index / (values.length - 1)) * 100,
      y: 28 - ((value - min) / span) * 24,
    })),
  );
  return (
    <svg
      viewBox="0 0 100 30"
      preserveAspectRatio="none"
      className={cx("text-accent", className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.25" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L 100 30 L 0 30 Z`} fill={`url(#${id})`} />
      <path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function StatTile({
  label,
  value,
  icon,
  note,
  trend,
}: {
  label: string;
  value: ReactNode;
  icon?: IconName;
  note?: ReactNode;
  trend?: readonly number[];
}) {
  return (
    <div className={cx(CARD, "flex min-w-0 flex-col gap-1.5 p-4")}>
      <dt className="flex items-center justify-between gap-2 text-xs font-medium text-fg-muted">
        {label}
        {icon && <Icon name={icon} className="size-4 shrink-0 text-fg-subtle" />}
      </dt>
      <dd className="flex items-end justify-between gap-3">
        <span className="text-2xl font-bold tracking-tight tabular-nums">{value}</span>
        {trend && <TrendLine values={trend} className="h-8 w-20 min-w-0 shrink" />}
        {note && <span className="shrink-0 text-xs text-fg-muted">{note}</span>}
      </dd>
    </div>
  );
}

function Stats({ overview }: { overview: ProfileOverview }) {
  const { stats, rating } = overview;
  const winRate =
    stats.races > 0 ? `${((100 * stats.wins) / stats.races).toFixed(1)}% win rate` : null;
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatTile label="Best WPM" value={fixed(stats.bestWpm)} trend={stats.recentWpm} />
      <StatTile label="Average WPM" value={fixed(stats.averageWpm)} />
      <StatTile label="Accuracy" value={fixed(stats.averageAccuracy, "%")} />
      <StatTile label="Tests" value={stats.testsCompleted.toLocaleString()} />
      <StatTile label="Races" value={stats.races.toLocaleString()} />
      <StatTile label="Wins" icon="trophy" value={stats.wins.toLocaleString()} note={winRate} />
      <StatTile
        label="Streak"
        icon="flame"
        value={`${String(stats.streakDays)} ${stats.streakDays === 1 ? "day" : "days"}`}
      />
      <StatTile
        label={rating ? `Rating · Season ${String(rating.season)}` : "Rating"}
        value={
          rating ? (
            rating.rating
          ) : (
            <span className="flex items-center gap-2">
              Unrated
              <span className="rounded-full bg-surface-muted px-2 py-0.5 text-xs font-medium text-fg-muted">
                {dash}
              </span>
            </span>
          )
        }
        note={rating ? <DivisionBadge rating={rating.rating} /> : undefined}
      />
    </dl>
  );
}

/** The header: avatar, name and level, the XP bar, the rank insignia and the actions. */
function Identity({
  user,
  overview,
  own,
  signedIn,
}: {
  user: {
    username: string;
    displayName: string;
    avatarUrl: string | null;
    bio: string | null;
    xp: number;
    joinedAt: string;
  };
  overview: ProfileOverview;
  own: boolean;
  signedIn: boolean;
}) {
  const level = levelInfo(user.xp);
  const into = level.levelSpan === null ? null : level.intoLevel;
  const header = (
    <header className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
      <div className="flex min-w-0 items-center gap-4 sm:gap-5">
        <FramedAvatar
          name={user.displayName}
          url={user.avatarUrl}
          showcase={overview.showcase}
          size={84}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h1 className="truncate text-2xl font-bold tracking-tight">{user.displayName}</h1>
            <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-fg">
              {level.label}
            </span>
            <TitlePlate id={overview.showcase.title} />
          </div>
          <p className="text-sm text-fg-muted">
            @{user.username} · Joined {shortDate(user.joinedAt)} · {user.xp.toLocaleString()} XP
          </p>
          <div className="mt-1 flex max-w-sm flex-col gap-1">
            <div className="flex justify-between text-xs text-fg-muted tabular-nums">
              <span>Level {level.level}</span>
              <span>
                {into === null
                  ? "Max level"
                  : `${into.toLocaleString()} XP / ${(level.levelSpan ?? 0).toLocaleString()} XP`}
              </span>
            </div>
            <div
              className="h-2 overflow-hidden rounded-full bg-surface-muted"
              role="progressbar"
              aria-label="Progress to the next level"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(level.progress * 100)}
            >
              <span
                className="block h-full rounded-full bg-accent"
                style={{ width: `${String(Math.max(2, level.progress * 100))}%` }}
              />
            </div>
          </div>
          {user.bio && <p className="mt-1 max-w-prose text-sm">{user.bio}</p>}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-4 md:flex-col md:items-end">
        <RankInsignia level={level.level} size={72} />
        {own ? (
          <Link
            href="/achievements"
            className="rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-medium hover:border-accent hover:text-accent"
          >
            Edit showcase
          </Link>
        ) : (
          <>
            {/* Their best run, replayed beside you: nobody needs to be online. */}
            {(overview.stats.races > 0 || overview.stats.testsCompleted > 0) && (
              <Link
                href={`/race?ghost=${encodeURIComponent(user.username)}`}
                className="rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-medium hover:border-accent hover:text-accent"
              >
                <span aria-hidden="true">👻</span> Race their ghost
              </Link>
            )}
            {signedIn && (
              <ProfileActions username={user.username} relationship={overview.relationship} />
            )}
          </>
        )}
      </div>
    </header>
  );
  // A chosen banner sets the scene; without one the card takes the theme's accent glow.
  return overview.showcase.banner ? (
    <Banner id={overview.showcase.banner} className="p-5 sm:p-7">
      {header}
    </Banner>
  ) : (
    <div
      className={cx(CARD, "relative overflow-hidden p-5 sm:p-7")}
      style={{
        backgroundImage:
          "radial-gradient(60% 120% at 0% 0%, color-mix(in srgb, var(--tl-accent) 14%, transparent), transparent 70%), radial-gradient(40% 90% at 100% 100%, color-mix(in srgb, var(--tl-accent) 8%, transparent), transparent 70%)",
      }}
    >
      {header}
    </div>
  );
}

function PersonalBests({ bests }: { bests: ProfileOverview["personalBests"] }) {
  return (
    <Section title="Personal Bests">
      {bests.length === 0 ? (
        <p className="text-sm text-fg-muted">No records yet.</p>
      ) : (
        <ul className="divide-y divide-border text-sm">
          {bests.map((best) => (
            <li key={best.label} className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0 truncate text-fg-muted" title={best.label}>
                {best.label}
              </span>
              <span className="shrink-0 font-semibold tabular-nums">
                {best.wpm.toFixed(1)} wpm · {best.accuracy.toFixed(1)}%
              </span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/** Medals earned, then the next ones to earn (secret ones stay hidden), dimmed and locked. */
function Achievements({ achievements }: { achievements: ProfileOverview["achievements"] }) {
  const earned = new Set(achievements.map((entry) => entry.code));
  const locked = ACHIEVEMENT_CATALOGUE.filter(
    (def) => !earned.has(def.code) && !def.isSecret,
  ).slice(0, Math.max(0, MEDAL_SLOTS - achievements.length));
  const medals = [
    ...achievements.map((entry) => ({
      code: entry.code,
      name: entry.name,
      hint: `${entry.name}: ${entry.description}`,
      open: true,
    })),
    ...locked.map((def) => ({
      code: def.code,
      name: def.name,
      hint: `${def.name} (locked): ${def.description}`,
      open: false,
    })),
  ];
  return (
    <Section
      title={`Achievements (${String(achievements.length)})`}
      aside={
        <span className="text-xs text-fg-muted">
          {achievements.length} of {ACHIEVEMENT_CATALOGUE.filter((def) => !def.isSecret).length}
        </span>
      }
    >
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] gap-x-2 gap-y-4">
        {medals.map((medal) => {
          const def = achievementDefinition(medal.code);
          return (
            <li
              key={medal.code}
              title={medal.hint}
              className="flex flex-col items-center gap-1.5 text-center"
            >
              <span className={cx("relative", !medal.open && "opacity-45 grayscale-[0.6]")}>
                {def ? (
                  <RewardArt art={def} group={def.group} size={52} />
                ) : (
                  <span className="grid size-13 place-items-center rounded-full bg-accent-soft text-accent">
                    ★
                  </span>
                )}
                {!medal.open && (
                  <span className="absolute -right-0.5 -bottom-0.5 grid size-5 place-items-center rounded-full border border-border bg-surface text-fg-muted">
                    <svg
                      viewBox="0 0 24 24"
                      className="size-3"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      aria-hidden="true"
                    >
                      <rect x="5" y="11" width="14" height="10" rx="2" />
                      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                    </svg>
                  </span>
                )}
              </span>
              <span
                className={cx(
                  "line-clamp-2 text-[11px] leading-tight",
                  medal.open ? "text-fg" : "text-fg-subtle",
                )}
              >
                {medal.name}
              </span>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function SharedResults({ results }: { results: ProfileOverview["sharedResults"] }) {
  return (
    <Section title="Shared Results">
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {results.map((result) => (
          <li key={result.attemptId}>
            <Link
              href={`/r/${result.attemptId}`}
              className={cx(
                CARD,
                "flex items-end justify-between gap-3 p-4 transition-colors hover:border-accent",
              )}
            >
              <span className="flex min-w-0 flex-col">
                <span className="text-sm whitespace-nowrap">
                  <span className="text-2xl font-bold tabular-nums">{Math.round(result.wpm)}</span>{" "}
                  wpm · <span className="font-semibold">{result.accuracy.toFixed(1)}%</span>
                </span>
                <span className="text-xs text-fg-muted">{shortDate(result.sharedAt)}</span>
              </span>
              <TrendLine values={result.samples} className="h-8 w-20 shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** A public profile, laid out like a player card: identity, stats, records, medals, races. */
export function ProfileView({ username }: { username: string }) {
  const { isAuthenticated } = useAuth();
  const profile = usePublicProfile(username);
  const overview = useProfileOverview(username);

  if (profile.isPending || overview.isPending) return <Spinner />;
  if (profile.error || overview.error) {
    const error = profile.error ?? overview.error;
    return (
      <Alert tone="error">
        {/* 422: not even a valid username (e.g. "nobody-here"), so no such profile either. */}
        {error instanceof ApiError && (error.status === 404 || error.status === 422)
          ? "This profile doesn't exist or isn't visible to you."
          : errorMessage(error)}
      </Alert>
    );
  }
  const user = profile.data;
  const data = overview.data;
  const own = data.relationship === "self";

  return (
    <div className="flex flex-col gap-8">
      <Identity user={user} overview={data} own={own} signedIn={isAuthenticated} />

      <Stats overview={data} />

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-10">
        <PersonalBests bests={data.personalBests} />
        <Achievements achievements={data.achievements} />
      </div>

      {data.sharedResults.length > 0 && <SharedResults results={data.sharedResults} />}

      <Section title="Competition History">
        <ProfileRaces username={user.username} />
      </Section>

      {isAuthenticated && !own && (
        <div className="flex justify-center pt-2">
          <ReportForm username={user.username} />
        </div>
      )}
    </div>
  );
}
