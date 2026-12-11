"use client";

import type { RoomState } from "@typinglab/shared";
import { useEffect, useRef } from "react";

import { loadSoundEngine } from "@/features/typing/lib/sound";
import type { RaceCue } from "@/features/typing/lib/sound/engine";
import { useTestPreferencesStore } from "@/stores/test-preferences-store";

import type { RacePhase } from "../lib/race";

/** Overtakes sound at most this often: a pack of racers shouldn't rattle. */
const PASS_GAP_MS = 1200;

/**
 * Race sounds (off unless chosen in Sound settings): a beep for each of the last three
 * seconds, a pulse at the start, a pop when you move up a place, and a chime when you finish.
 */
export function useRaceSounds(room: RoomState | null, phase: RacePhase | null, me?: string) {
  const sound = useTestPreferencesStore((state) => state.device.sound);
  const last = useRef<{ second: number | null; kind: string | null; place: number | null }>({
    second: null,
    kind: null,
    place: null,
  });
  const lastPass = useRef(0);
  const finished = useRef(false);

  useEffect(() => {
    if (!sound.race || !room || !phase) return;
    const play = (cue: RaceCue) => {
      void loadSoundEngine().then((engine) => {
        engine.playRaceCue(cue, sound);
      });
    };
    const previous = last.current;
    if (phase.kind === "countdown") {
      const second = Math.ceil(phase.remainingMs / 1000);
      if (second <= 3 && second >= 1 && second !== previous.second) play("tick");
      previous.second = second;
    } else {
      previous.second = null;
    }
    if (phase.kind === "racing" && previous.kind === "countdown") play("go");
    if (phase.kind === "lobby") finished.current = false;

    const mine = room.players.find((player) => player.username === me);
    if (phase.kind === "racing" && mine) {
      const place = mine.position;
      const now = Date.now();
      if (
        place !== null &&
        previous.place !== null &&
        place < previous.place &&
        mine.progress < 1 &&
        now - lastPass.current > PASS_GAP_MS
      ) {
        lastPass.current = now;
        play("pass");
      }
      previous.place = place;
    } else {
      previous.place = null;
    }
    if (mine?.result && !finished.current) {
      finished.current = true;
      play("finish");
    }
    previous.kind = phase.kind;
  }, [sound, room, phase, me]);
}
