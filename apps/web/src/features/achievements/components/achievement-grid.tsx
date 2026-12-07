"use client";

import { Alert } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { errorMessage } from "@/lib/api-client";
import { cx } from "@/lib/cx";

import { useMyAchievements } from "../api";

/** Every achievement with the signed-in user's progress; secret ones appear once earned. */
export function AchievementGrid() {
  const achievements = useMyAchievements();
  if (achievements.isPending) return <Spinner />;
  if (achievements.error) return <Alert tone="error">{errorMessage(achievements.error)}</Alert>;

  const unlocked = achievements.data.filter((achievement) => achievement.unlockedAt).length;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-fg-muted">
        {unlocked} of {achievements.data.length} unlocked. Only verified results count.
      </p>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {achievements.data.map((achievement) => {
          const done = achievement.unlockedAt !== null;
          const target = achievement.target ?? 1;
          const progress = Math.min(achievement.progress, target);
          return (
            <li
              key={achievement.code}
              className={cx(
                "flex flex-col gap-2 rounded-xl border p-4",
                done ? "border-warning/40 bg-warning/5" : "border-border",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <h2 className={cx("text-sm font-semibold", !done && "text-fg-muted")}>
                  {achievement.name}
                </h2>
                <span className="text-xs whitespace-nowrap text-fg-subtle">
                  {achievement.xpReward} XP
                </span>
              </div>
              <p className="text-xs text-fg-muted">{achievement.description}</p>
              {done ? (
                <p className="text-xs font-medium text-warning">
                  Unlocked {new Date(achievement.unlockedAt ?? "").toLocaleDateString()}
                </p>
              ) : (
                target > 1 && (
                  <div
                    role="progressbar"
                    aria-label={`${achievement.name} progress`}
                    aria-valuemin={0}
                    aria-valuemax={target}
                    aria-valuenow={progress}
                    className="h-1.5 overflow-hidden rounded-full bg-surface-muted"
                  >
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${String((progress / target) * 100)}%` }}
                    />
                  </div>
                )
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
