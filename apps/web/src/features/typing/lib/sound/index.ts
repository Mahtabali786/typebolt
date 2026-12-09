/** The sound engine, loaded on demand: pages without sound never download it. */
import type * as Engine from "./engine";

export type SoundEngine = typeof Engine;

let engine: Promise<SoundEngine> | undefined;

export function loadSoundEngine(): Promise<SoundEngine> {
  engine ??= import("./engine");
  return engine;
}
