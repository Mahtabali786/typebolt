"use client";

import type { ProfileOverview } from "@typinglab/shared";
import Link from "next/link";
import type { ReactNode } from "react";

import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { DivisionBadge } from "@/components/ui/division-badge";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/features/auth/api";
import { ApiError, errorMessage } from "@/lib/api-client";

import { useProfileOverview, usePublicProfile } from "../api";
import { ProfileActions } from "./profile-actions";
import { ProfileRaces } from "./profile-races";
import { ReportForm } from "./report-form";

const dash = "–";
const fixed = (value: number | null, suffix = "") =>
  value === null ? dash : `${value.toFixed(1)}${suffix}`;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Stats({ overview }: { overview: ProfileOverview }) {
  const { stats, rating } = overview;
  const tiles = [
    { label: "Best WPM", value: fixed(stats.bestWpm) },
    { label: "Average WPM", value: fixed(stats.averageWpm) },
    { label: "Accuracy", value: fixed(stats.averageAccuracy, "%") },
    { label: "Tests", value: String(stats.testsCompleted) },
    { label: "Races", value: String(stats.races) },
    { label: "Wins", value: String(stats.wins) },
    {
      label: "Streak",
      value: `${String(stats.streakDays)} ${stats.streakDays === 1 ? "day" : "days"}`,
    },
    {
      label: rating ? `Rating · Season ${String(rating.season)}` : "Rating",
      value: rating ? (
        <span className="flex flex-col gap-1">
          {rating.rating}
          <DivisionBadge rating={rating.rating} progress />
        </span>
      ) : (
        "Unrated"
      ),
    },
  ] satisfies { label: string; value: ReactNode }[];
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {tiles.map((tile) => (
        <div key={tile.label} className="rounded-xl border border-border p-3">
          <dt className="text-xs text-fg-muted">{tile.label}</dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums">{tile.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A public profile: identity, stats, rating, records, achievements, shared results, races. */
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
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-4">
          <Avatar name={user.displayName} url={user.avatarUrl} size="lg" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{user.displayName}</h1>
            <p className="text-sm text-fg-muted">
              @{user.username} · joined {new Date(user.joinedAt).toLocaleDateString()} · {user.xp}{" "}
              XP
            </p>
            {user.bio && <p className="mt-2 max-w-prose text-sm">{user.bio}</p>}
          </div>
        </div>
        {own ? (
          <Link href="/settings/profile" className="text-sm text-accent hover:underline">
            Edit profile
          </Link>
        ) : (
          isAuthenticated && (
            <ProfileActions username={user.username} relationship={data.relationship} />
          )
        )}
      </header>

      <Stats overview={data} />

      <div className="grid gap-10 md:grid-cols-2">
        <Section title="Personal bests">
          {data.personalBests.length === 0 ? (
            <p className="text-sm text-fg-muted">No records yet.</p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {data.personalBests.map((best) => (
                <li key={best.label} className="flex justify-between gap-3 py-2">
                  <span className="text-fg-muted">{best.label}</span>
                  <span className="tabular-nums">
                    <span className="font-semibold">{best.wpm.toFixed(1)}</span> wpm ·{" "}
                    {best.accuracy.toFixed(1)}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title={`Achievements (${String(data.achievements.length)})`}>
          {data.achievements.length === 0 ? (
            <p className="text-sm text-fg-muted">None unlocked yet.</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {data.achievements.map((achievement) => (
                <li
                  key={achievement.code}
                  title={achievement.description}
                  className="rounded-full bg-warning/15 px-2.5 py-1 text-xs font-medium text-warning"
                >
                  {achievement.name}
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      {data.sharedResults.length > 0 && (
        <Section title="Shared results">
          <ul className="flex flex-wrap gap-3">
            {data.sharedResults.map((result) => (
              <li key={result.attemptId}>
                <Link
                  href={`/r/${result.attemptId}`}
                  className="block rounded-xl border border-border px-4 py-3 text-sm hover:border-accent"
                >
                  <span className="text-lg font-semibold tabular-nums">
                    {Math.round(result.wpm)}
                  </span>{" "}
                  wpm · {result.accuracy.toFixed(1)}%
                  <span className="block text-xs text-fg-muted">
                    {new Date(result.sharedAt).toLocaleDateString()}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Competition history">
        <ProfileRaces username={user.username} />
      </Section>

      {isAuthenticated && !own && <ReportForm username={user.username} />}
    </div>
  );
}
