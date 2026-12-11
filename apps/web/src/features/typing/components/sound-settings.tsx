"use client";

import { useState, type ReactNode } from "react";

import { Toggle } from "@/components/ui/toggle";
import { cx } from "@/lib/cx";

import { loadSoundEngine } from "../lib/sound";
import {
  EFFECT_RECIPES,
  EFFECT_SOUNDS,
  ENTER_RECIPES,
  ENTER_SOUNDS,
  KEYBOARD_GROUPS,
  KEYBOARD_RECIPES,
  soundLabel,
  type KeyboardSound,
  type SoundChoice,
} from "../lib/sound/catalog";
import {
  DEFAULT_SOUND,
  SOUND_KEY_LABEL,
  SOUND_KEYS,
  type KeySound,
  type SoundKey,
  type SoundSettings,
} from "../lib/sound/settings";
import { LookRow, SettledSlider } from "./look-settings";

/**
 * Keyboard sounds (the test's settings pop-up and Settings → Keyboard): the keyboard, the
 * feel (pitch, intensity, variation), feedback sounds, and each key on its own, with a
 * preview on everything. Stored on this device; never tied to the visual theme.
 */

function preview(
  settings: SoundSettings,
  sound: SoundChoice | { keyboard: KeyboardSound },
  key?: SoundKey,
  volume?: number,
) {
  void loadSoundEngine().then((engine) => {
    engine.unlockAudio();
    engine.previewSound(settings, sound, key, volume);
  });
}

/** A short phrase on a keyboard: two letters and a space. */
function previewKeyboard(settings: SoundSettings, keyboard: KeyboardSound) {
  void loadSoundEngine().then((engine) => {
    engine.unlockAudio();
    const steps: SoundKey[] = ["char", "char", "char", "space"];
    steps.forEach((key, index) => {
      setTimeout(() => {
        engine.previewSound(settings, { keyboard }, key);
      }, index * 115);
    });
  });
}

function PlayButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex size-8 shrink-0 items-center justify-center rounded-full text-fg-muted ring-1 ring-border transition-colors hover:bg-surface-muted hover:text-accent"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5 fill-current">
        <path d="M8 5.5v13l10.5-6.5L8 5.5Z" />
      </svg>
    </button>
  );
}

function SoundSelect({
  label,
  value,
  onChange,
  extra,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Options before the library (keyboard sound, off…). */
  extra: readonly { value: string; label: string }[];
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => {
        onChange(event.target.value);
      }}
      className="h-9 max-w-48 rounded-lg border border-border bg-surface px-2.5 text-sm text-fg hover:border-fg-subtle"
    >
      {extra.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
      <optgroup label="Effects">
        {EFFECT_SOUNDS.map((sound) => (
          <option key={sound} value={sound}>
            {EFFECT_RECIPES[sound].label}
          </option>
        ))}
      </optgroup>
      <optgroup label="Return sounds">
        {ENTER_SOUNDS.map((sound) => (
          <option key={sound} value={sound}>
            {ENTER_RECIPES[sound].label}
          </option>
        ))}
      </optgroup>
    </select>
  );
}

function Section({
  title,
  hint,
  children,
  collapsible = false,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  collapsible?: boolean;
}) {
  const [open, setOpen] = useState(!collapsible);
  return (
    <section className="flex flex-col pt-4">
      {collapsible ? (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => {
            setOpen(!open);
          }}
          className="flex items-center justify-between text-start"
        >
          <span>
            <span className="block text-[11px] font-semibold tracking-wide text-fg-muted uppercase">
              {title}
            </span>
            {hint && <span className="block text-xs text-fg-muted">{hint}</span>}
          </span>
          <span
            aria-hidden="true"
            className={cx("text-fg-muted transition-transform", open && "rotate-180")}
          >
            ▾
          </span>
        </button>
      ) : (
        <div>
          <p className="text-[11px] font-semibold tracking-wide text-fg-muted uppercase">{title}</p>
          {hint && <p className="text-xs text-fg-muted">{hint}</p>}
        </div>
      )}
      {open && <div className="mt-1">{children}</div>}
    </section>
  );
}

export function SoundSettingsPanel({
  enabled,
  onEnabled,
  sound,
  update,
}: {
  enabled: boolean;
  onEnabled: (enabled: boolean) => void;
  sound: SoundSettings;
  update: (patch: Partial<SoundSettings>) => void;
}) {
  const setKey = (key: SoundKey, patch: Partial<KeySound>) => {
    update({ keys: { ...sound.keys, [key]: { ...sound.keys[key], ...patch } } });
  };

  return (
    <div className="flex flex-col">
      <div className="divide-y divide-border">
        <LookRow label="Sound on keypress">
          <Toggle label="Sound on keypress" checked={enabled} onChange={onEnabled} />
        </LookRow>
        <LookRow
          label="Race sounds"
          hint="Countdown beeps, a pop when you overtake someone, a chime at the finish."
        >
          <Toggle
            label="Race sounds"
            checked={sound.race}
            onChange={(race) => {
              update({ race });
              if (race) {
                void loadSoundEngine().then((engine) => {
                  engine.unlockAudio();
                  engine.playRaceCue("go", { ...sound, race });
                });
              }
            }}
          />
        </LookRow>
        {enabled && (
          <>
            <LookRow label="Silent mode" hint="Mutes every sound and keeps your choices.">
              <Toggle
                label="Silent mode"
                checked={sound.silent}
                onChange={(silent) => {
                  update({ silent });
                }}
              />
            </LookRow>
            <LookRow label="Master volume">
              <SettledSlider
                label="Master volume"
                value={sound.master}
                min={0}
                max={100}
                step={1}
                format={(value) => `${String(value)}%`}
                onSettle={(master) => {
                  update({ master });
                  preview({ ...sound, master }, { keyboard: sound.keyboard });
                }}
              />
            </LookRow>
          </>
        )}
      </div>

      {enabled && (
        <>
          <Section title="Keyboard" hint="Click a keyboard to hear it and use it.">
            <div className="flex flex-col gap-3 pt-2">
              {Object.entries(KEYBOARD_GROUPS).map(([group, keyboards]) => (
                <div key={group}>
                  <p className="pb-1.5 text-xs font-medium text-fg-muted">{group}</p>
                  <div
                    role="radiogroup"
                    aria-label={`${group} keyboards`}
                    className="grid grid-cols-2 gap-1.5 sm:grid-cols-3"
                  >
                    {keyboards.map((keyboard: KeyboardSound) => {
                      const selected = sound.keyboard === keyboard;
                      return (
                        <button
                          key={keyboard}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => {
                            update({ keyboard });
                            previewKeyboard(sound, keyboard);
                          }}
                          className={cx(
                            "rounded-lg px-2.5 py-2 text-start text-sm transition-colors",
                            selected
                              ? "bg-accent-soft font-medium ring-2 ring-accent"
                              : "ring-1 ring-border hover:bg-surface-muted",
                          )}
                        >
                          {KEYBOARD_RECIPES[keyboard].label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </Section>

          <Section title="Feel">
            <div className="divide-y divide-border">
              <LookRow label="Pitch" hint="Lower for deeper keys, higher for brighter ones.">
                <SettledSlider
                  label="Pitch"
                  value={sound.pitch}
                  min={-12}
                  max={12}
                  step={1}
                  format={(value) => (value > 0 ? `+${String(value)}` : String(value))}
                  onSettle={(pitch) => {
                    update({ pitch });
                    preview({ ...sound, pitch }, { keyboard: sound.keyboard });
                  }}
                />
              </LookRow>
              <LookRow label="Intensity" hint="How hard and bright each press sounds.">
                <SettledSlider
                  label="Sound intensity"
                  value={sound.intensity}
                  min={0}
                  max={100}
                  step={1}
                  format={(value) => `${String(value)}%`}
                  onSettle={(intensity) => {
                    update({ intensity });
                    preview({ ...sound, intensity }, { keyboard: sound.keyboard });
                  }}
                />
              </LookRow>
              <LookRow label="Variation" hint="How much each press differs from the last.">
                <SettledSlider
                  label="Sound variation"
                  value={sound.variation}
                  min={0}
                  max={100}
                  step={1}
                  format={(value) => `${String(value)}%`}
                  onSettle={(variation) => {
                    update({ variation });
                  }}
                />
              </LookRow>
            </div>
          </Section>

          <Section title="Feedback">
            <div className="divide-y divide-border">
              <LookRow label="Correct key">
                <div className="flex items-center gap-2">
                  <SoundSelect
                    label="Correct key sound"
                    value={sound.correct}
                    extra={[{ value: "key", label: "Key's own sound" }]}
                    onChange={(value) => {
                      update({ correct: value as SoundSettings["correct"] });
                    }}
                  />
                  <PlayButton
                    label="Play the correct key sound"
                    onClick={() => {
                      preview(
                        sound,
                        sound.correct === "key" ? { keyboard: sound.keyboard } : sound.correct,
                      );
                    }}
                  />
                </div>
              </LookRow>
              <LookRow label="Incorrect key">
                <div className="flex items-center gap-2">
                  <SoundSelect
                    label="Incorrect key sound"
                    value={sound.incorrect}
                    extra={[{ value: "key", label: "Key's own sound" }]}
                    onChange={(value) => {
                      update({ incorrect: value as SoundSettings["incorrect"] });
                    }}
                  />
                  <PlayButton
                    label="Play the incorrect key sound"
                    onClick={() => {
                      preview(
                        sound,
                        sound.incorrect === "key" ? { keyboard: sound.keyboard } : sound.incorrect,
                      );
                    }}
                  />
                </div>
              </LookRow>
              <LookRow label="Held keys" hint="A softer press each time a held key repeats.">
                <Toggle
                  label="Sound for held keys"
                  checked={sound.hold}
                  onChange={(hold) => {
                    update({ hold });
                  }}
                />
              </LookRow>
              <LookRow label="Test complete">
                <div className="flex items-center gap-2">
                  <SoundSelect
                    label="Completion sound"
                    value={sound.completion}
                    extra={[{ value: "off", label: "None" }]}
                    onChange={(value) => {
                      update({ completion: value as SoundSettings["completion"] });
                    }}
                  />
                  {sound.completion !== "off" && (
                    <PlayButton
                      label="Play the completion sound"
                      onClick={() => {
                        if (sound.completion !== "off") preview(sound, sound.completion, "enter");
                      }}
                    />
                  )}
                </div>
              </LookRow>
            </div>
          </Section>

          <Section
            title="Individual keys"
            hint="Turn keys on or off and give each its own sound and volume."
            collapsible
          >
            <div className="divide-y divide-border">
              {SOUND_KEYS.map((key) => {
                const value = sound.keys[key];
                return (
                  <div key={key} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
                    <Toggle
                      label={`${SOUND_KEY_LABEL[key]} sound`}
                      checked={value.on}
                      onChange={(on) => {
                        setKey(key, { on });
                      }}
                    />
                    <span className="w-32 text-sm font-medium">{SOUND_KEY_LABEL[key]}</span>
                    <SoundSelect
                      label={`${SOUND_KEY_LABEL[key]} sound`}
                      value={value.sound}
                      extra={[{ value: "keyboard", label: "Keyboard sound" }]}
                      onChange={(next) => {
                        setKey(key, { sound: next as SoundChoice });
                        preview(
                          sound,
                          next === "keyboard"
                            ? { keyboard: sound.keyboard }
                            : (next as SoundChoice),
                          key,
                          value.volume,
                        );
                      }}
                    />
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={value.volume}
                      aria-label={`${SOUND_KEY_LABEL[key]} volume`}
                      aria-valuetext={`${String(value.volume)}%`}
                      disabled={!value.on}
                      onChange={(event) => {
                        setKey(key, { volume: Number(event.target.value) });
                      }}
                      className="w-24 accent-(--color-accent) disabled:opacity-40"
                    />
                    <PlayButton
                      label={`Play the ${SOUND_KEY_LABEL[key]} sound`}
                      onClick={() => {
                        preview(
                          sound,
                          value.sound === "keyboard" ? { keyboard: sound.keyboard } : value.sound,
                          key,
                          value.volume,
                        );
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </Section>

          <Section
            title="Sound library"
            hint="Listen to every effect and return sound."
            collapsible
          >
            <div className="flex flex-wrap gap-1.5 pt-2">
              {[...EFFECT_SOUNDS, ...ENTER_SOUNDS.filter((item) => item !== "silent")].map(
                (item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      preview(sound, item, "char");
                    }}
                    className="rounded-full px-3 py-1.5 text-xs text-fg-muted ring-1 ring-border transition-colors hover:bg-surface-muted hover:text-fg"
                  >
                    ▸ {soundLabel(item)}
                  </button>
                ),
              )}
            </div>
          </Section>

          <div className="flex items-center justify-between pt-4">
            <p className="text-xs text-fg-muted">
              Sounds stay on this device and don&apos;t change with the theme.
            </p>
            <button
              type="button"
              onClick={() => {
                update(DEFAULT_SOUND);
              }}
              className="text-xs font-medium text-fg-muted hover:text-fg"
            >
              Reset sounds
            </button>
          </div>
        </>
      )}
    </div>
  );
}
