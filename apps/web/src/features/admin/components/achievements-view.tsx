"use client";

import type { AdminAchievement } from "@typinglab/shared";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { errorMessage } from "@/lib/api-client";

import { useAdminAchievements, useUpdateAchievement } from "../api";
import { PageTitle, StatusBadge, Switch } from "./ui";

function Editor({ achievement, onDone }: { achievement: AdminAchievement; onDone: () => void }) {
  const update = useUpdateAchievement();
  const [name, setName] = useState(achievement.name);
  const [description, setDescription] = useState(achievement.description);
  const [xpReward, setXpReward] = useState(String(achievement.xpReward));
  const [sortOrder, setSortOrder] = useState(String(achievement.sortOrder));
  const [isSecret, setIsSecret] = useState(achievement.isSecret);
  const [isActive, setIsActive] = useState(achievement.isActive);
  return (
    <form
      className="mt-3 grid gap-3 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        update.mutate(
          {
            id: achievement.id,
            patch: {
              name,
              description,
              xpReward: Number(xpReward),
              sortOrder: Number(sortOrder),
              isSecret,
              isActive,
            },
          },
          { onSuccess: onDone },
        );
      }}
    >
      <TextField
        label="Name"
        value={name}
        maxLength={60}
        onChange={(event) => {
          setName(event.target.value);
        }}
      />
      <TextField
        label="Description"
        value={description}
        maxLength={200}
        onChange={(event) => {
          setDescription(event.target.value);
        }}
      />
      <TextField
        label="XP reward"
        type="number"
        min={0}
        max={5000}
        value={xpReward}
        onChange={(event) => {
          setXpReward(event.target.value);
        }}
      />
      <TextField
        label="Sort order"
        type="number"
        min={0}
        value={sortOrder}
        onChange={(event) => {
          setSortOrder(event.target.value);
        }}
      />
      <Switch label="Secret until unlocked" checked={isSecret} onChange={setIsSecret} />
      <Switch
        label="Active (retired achievements stop progressing)"
        checked={isActive}
        onChange={setIsActive}
      />
      {update.error && (
        <p role="alert" className="text-xs text-error sm:col-span-2">
          {errorMessage(update.error)}
        </p>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" className="h-8 text-xs" pending={update.isPending}>
          Save
        </Button>
        <Button type="button" variant="ghost" className="h-8 text-xs" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** The achievement catalogue. Rules are code; presentation and rewards are editable. */
export function AchievementsView() {
  const achievements = useAdminAchievements();
  const [editing, setEditing] = useState<string | null>(null);
  if (achievements.isPending) return <Spinner />;
  if (achievements.error) return <Alert tone="error">{errorMessage(achievements.error)}</Alert>;
  return (
    <div className="flex flex-col gap-4">
      <PageTitle
        title="Achievements"
        description="Rules come from code. You can rename, re-word, re-order, change rewards, hide or retire achievements. Earned unlocks and XP are kept."
      />
      <ul className="flex flex-col gap-2">
        {achievements.data.map((achievement) => (
          <li key={achievement.id} className="rounded-xl border border-border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm">
                <span className="font-medium">{achievement.name}</span>{" "}
                <span className="font-mono text-xs text-fg-subtle">{achievement.code}</span>
                <span className="block text-xs text-fg-muted">{achievement.description}</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-fg-muted">
                  {achievement.xpReward} XP · {achievement.unlockedBy} unlocked
                </span>
                {achievement.isSecret && <StatusBadge value="secret" tone="muted" />}
                {!achievement.isActive && <StatusBadge value="retired" tone="bad" />}
                <Button
                  variant="secondary"
                  className="h-7 text-xs"
                  onClick={() => {
                    setEditing(editing === achievement.id ? null : achievement.id);
                  }}
                >
                  Edit
                </Button>
              </div>
            </div>
            {editing === achievement.id && (
              <Editor
                achievement={achievement}
                onDone={() => {
                  setEditing(null);
                }}
              />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
