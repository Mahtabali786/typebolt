"use client";

import { RACE_LIMITS, type RaceSettings, type RoomState } from "@typinglab/shared";

import { Select } from "@/components/ui/select";

const WORD_COUNTS = ["10", "30", "50", "75", "100"] as const;
interface Option {
  value: string;
  label: string;
}

const TIME_LIMITS: readonly Option[] = [
  { value: "30", label: "30 s" },
  { value: "60", label: "1 min" },
  { value: "120", label: "2 min" },
  { value: "180", label: "3 min" },
  { value: "300", label: "5 min" },
];
const TEXTS: readonly { value: RaceSettings["text"]; label: string }[] = [
  { value: "words", label: "Common words" },
  { value: "passage", label: "Prose passage" },
];
const PLAYER_COUNTS = Array.from(
  { length: RACE_LIMITS.maxPlayers - RACE_LIMITS.minPlayers + 1 },
  (_, index) => String(RACE_LIMITS.minPlayers + index),
);

interface RoomSettingsProps {
  room: RoomState;
  editable: boolean;
  onChange: (settings: Partial<RaceSettings>, maxPlayers?: number) => void;
}

/** The race's text and limits; only the host can change them, and only in the lobby. */
export function RoomSettings({ room, editable, onChange }: RoomSettingsProps) {
  const { settings } = room;
  const field = "flex flex-col gap-1 text-xs text-fg-muted";
  return (
    <section aria-label="Race settings" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <label className={field}>
        Text
        <Select
          value={settings.text}
          options={TEXTS}
          disabled={!editable}
          onChange={(text) => {
            onChange({ text });
          }}
        />
      </label>
      <label className={field}>
        Words
        <Select
          value={String(settings.wordCount)}
          options={WORD_COUNTS.map((value) => ({ value, label: value }))}
          disabled={!editable || settings.text === "passage"}
          onChange={(value) => {
            onChange({ wordCount: Number(value) });
          }}
        />
      </label>
      <label className={field}>
        Time limit
        <Select
          value={String(settings.timeLimitSeconds)}
          options={TIME_LIMITS}
          disabled={!editable}
          onChange={(value) => {
            onChange({ timeLimitSeconds: Number(value) });
          }}
        />
      </label>
      <label className={field}>
        Players
        <Select
          value={String(room.maxPlayers)}
          options={PLAYER_COUNTS.map((value) => ({ value, label: value }))}
          disabled={!editable}
          onChange={(value) => {
            onChange({}, Number(value));
          }}
        />
      </label>
    </section>
  );
}
