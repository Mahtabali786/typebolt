"use client";

import { LANGUAGES, type AdminChallenge } from "@typinglab/shared";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { errorMessage } from "@/lib/api-client";

import { useChallenges, useDeleteChallenge, useSaveChallenge } from "../api";
import {
  challengeBody,
  describeChallenge,
  emptyChallenge,
  type ChallengeForm,
} from "../lib/challenges";
import { PageTitle, Pager } from "./ui";

function Editor({
  initial,
  id,
  locked,
  onDone,
}: {
  initial: ChallengeForm;
  id: string | null;
  locked: boolean;
  onDone: () => void;
}) {
  const save = useSaveChallenge();
  const [form, setForm] = useState(initial);
  const set = <K extends keyof ChallengeForm>(key: K, value: ChallengeForm[K]) => {
    setForm({ ...form, [key]: value });
  };
  const text =
    (
      key: "title" | "description" | "startsOn" | "length" | "minWpm" | "minAccuracy" | "xpReward",
    ) =>
    (event: { target: { value: string } }) => {
      set(key, event.target.value);
    };
  return (
    <form
      className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(challengeBody(form, id), { onSuccess: onDone });
      }}
    >
      <Select
        aria-label="Period"
        disabled={id !== null}
        value={form.period}
        options={[
          { value: "DAILY", label: "Daily" },
          { value: "WEEKLY", label: "Weekly (starts Monday)" },
        ]}
        onChange={(value) => {
          set("period", value);
        }}
      />
      <TextField
        label="Starts on (UTC date)"
        type="date"
        disabled={id !== null}
        value={form.startsOn}
        onChange={text("startsOn")}
      />
      <TextField label="Title" maxLength={80} value={form.title} onChange={text("title")} />
      <TextField
        label="Description"
        maxLength={500}
        value={form.description}
        onChange={text("description")}
      />
      <Select
        aria-label="Language"
        disabled={locked}
        value={form.language}
        options={Object.values(LANGUAGES).map((language) => ({
          value: language.code,
          label: language.name,
        }))}
        onChange={(value) => {
          set("language", value);
        }}
      />
      <Select
        aria-label="Mode"
        disabled={locked}
        value={form.mode}
        options={[
          { value: "time", label: "Time" },
          { value: "words", label: "Words" },
        ]}
        onChange={(value) => {
          set("mode", value);
        }}
      />
      <TextField
        label={form.mode === "time" ? "Seconds" : "Words"}
        type="number"
        disabled={locked}
        value={form.length}
        onChange={text("length")}
      />
      <TextField
        label="XP reward"
        type="number"
        min={0}
        max={5000}
        value={form.xpReward}
        onChange={text("xpReward")}
      />
      <TextField
        label="Minimum wpm"
        type="number"
        min={0}
        max={300}
        value={form.minWpm}
        onChange={text("minWpm")}
      />
      <TextField
        label="Minimum accuracy %"
        type="number"
        min={0}
        max={100}
        value={form.minAccuracy}
        onChange={text("minAccuracy")}
      />
      {locked && (
        <p className="text-xs text-fg-muted sm:col-span-2">
          Players have attempted this challenge, so its test can&apos;t change.
        </p>
      )}
      {save.error && (
        <p role="alert" className="text-xs text-error sm:col-span-2">
          {errorMessage(save.error)}
        </p>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" className="h-8 text-xs" pending={save.isPending}>
          {id === null ? "Create challenge" : "Save"}
        </Button>
        <Button type="button" variant="ghost" className="h-8 text-xs" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function Row({ challenge, onEdit }: { challenge: AdminChallenge; onEdit: () => void }) {
  const remove = useDeleteChallenge();
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 py-3">
      <div className="text-sm">
        <span className="font-medium">{challenge.title}</span>{" "}
        <span className="text-xs text-fg-muted">
          {challenge.period.toLowerCase()} · {challenge.startsOn}
        </span>
        <span className="block text-xs text-fg-muted">{describeChallenge(challenge)}</span>
        <span className="block text-xs text-fg-subtle">
          {challenge.attempts} attempts · {challenge.passed} passed · {challenge.xpReward} XP
        </span>
      </div>
      <div className="flex gap-2">
        <Button variant="secondary" className="h-7 text-xs" onClick={onEdit}>
          Edit
        </Button>
        {challenge.attempts === 0 && (
          <Button
            variant="ghost"
            className="h-7 text-xs text-error"
            pending={remove.isPending}
            onClick={() => {
              if (window.confirm(`Delete "${challenge.title}"?`)) remove.mutate(challenge.id);
            }}
          >
            Delete
          </Button>
        )}
      </div>
      {remove.error && (
        <p role="alert" className="w-full text-xs text-error">
          {errorMessage(remove.error)}
        </p>
      )}
    </li>
  );
}

/** Daily and weekly challenges: plan ahead, edit, and remove unattempted ones. */
export function ChallengesView() {
  const [when, setWhen] = useState("upcoming");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<{
    id: string | null;
    form: ChallengeForm;
    locked: boolean;
  } | null>(null);
  const challenges = useChallenges({ when, page, pageSize: 20 });

  return (
    <div className="flex flex-col gap-4">
      <PageTitle
        title="Daily challenges"
        description="One daily and one weekly challenge per date, in UTC."
      />
      <div className="flex flex-wrap gap-2">
        <Select
          aria-label="Show"
          value={when}
          options={[
            { value: "upcoming", label: "Today and upcoming" },
            { value: "past", label: "Past" },
            { value: "all", label: "All" },
          ]}
          onChange={(value) => {
            setWhen(value);
            setPage(1);
          }}
        />
        <Button
          className="h-9 text-sm"
          onClick={() => {
            setEditing({ id: null, form: emptyChallenge(), locked: false });
          }}
        >
          New challenge
        </Button>
      </div>
      {editing && (
        <Editor
          key={editing.id ?? "new"}
          initial={editing.form}
          id={editing.id}
          locked={editing.locked}
          onDone={() => {
            setEditing(null);
          }}
        />
      )}
      {challenges.isPending ? (
        <Spinner />
      ) : challenges.error ? (
        <Alert tone="error">{errorMessage(challenges.error)}</Alert>
      ) : challenges.data.items.length === 0 ? (
        <p className="text-sm text-fg-muted">No challenges scheduled.</p>
      ) : (
        <>
          <ul className="divide-y divide-border">
            {challenges.data.items.map((challenge) => (
              <Row
                key={challenge.id}
                challenge={challenge}
                onEdit={() => {
                  setEditing({
                    id: challenge.id,
                    form: emptyChallenge(challenge),
                    locked: challenge.attempts > 0,
                  });
                }}
              />
            ))}
          </ul>
          <Pager pagination={challenges.data.pagination} page={page} onPage={setPage} />
        </>
      )}
    </div>
  );
}
