import {
  KEYBOARD_RECIPES,
  recipeOf,
  type KeyboardSound,
  type Layer,
  type SoundChoice,
} from "./catalog";
import type { SoundKey, SoundSettings } from "./settings";

/**
 * Plays the typing sounds. Loaded only once sound is on (the typing test imports it lazily).
 *
 * Each sound is rendered once, offline, into a few slightly different takes (a fresh noise
 * burst and small changes in tone and length), cached, and replayed from memory: a key press
 * costs one buffer source and one gain node, so playback is immediate at any speed. Pitch,
 * volume and variation are applied at playback; a light shelf filter sets the intensity and a
 * compressor keeps fast bursts from clipping. At most a few sounds ring at once: the oldest
 * fades out to make room, so very fast typing never piles up into noise.
 */

const RATE = 44_100;
const TAKES = 4;
const MAX_VOICES = 8;

/** How each kind of key changes its keyboard's sound: lower and longer for the big keys. */
const KEY_SHAPE: Record<SoundKey, { freq: number; decay: number; gain: number }> = {
  char: { freq: 1, decay: 1, gain: 1 },
  space: { freq: 0.72, decay: 1.35, gain: 1.1 },
  enter: { freq: 0.8, decay: 1.25, gain: 1.1 },
  backspace: { freq: 0.9, decay: 1, gain: 0.95 },
  shift: { freq: 0.86, decay: 0.95, gain: 0.85 },
  tab: { freq: 0.88, decay: 0.95, gain: 0.85 },
  capslock: { freq: 0.84, decay: 1.05, gain: 0.85 },
  escape: { freq: 0.92, decay: 0.95, gain: 0.85 },
  arrows: { freq: 1.08, decay: 0.9, gain: 0.8 },
};

interface Chain {
  context: AudioContext;
  input: GainNode;
  shelf: BiquadFilterNode;
}

let chain: Chain | undefined;
const takes = new Map<string, AudioBuffer[]>();
const pending = new Map<string, Promise<AudioBuffer[]>>();
const voices: { source: AudioBufferSourceNode; gain: GainNode }[] = [];
const lastTake = new Map<string, number>();

function output(): Chain | undefined {
  if (typeof window === "undefined" || !("AudioContext" in window)) return undefined;
  if (!chain) {
    const context = new AudioContext({ latencyHint: "interactive" });
    const input = context.createGain();
    const shelf = context.createBiquadFilter();
    shelf.type = "highshelf";
    shelf.frequency.value = 3000;
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.002;
    compressor.release.value = 0.12;
    input.connect(shelf).connect(compressor).connect(context.destination);
    chain = { context, input, shelf };
  }
  return chain;
}

/**
 * Opens the audio output ahead of time. Creating the context opens the sound device, which
 * blocks the page for a few hundred milliseconds on some machines: done while the page is
 * idle, the first keystroke only resumes it (which doesn't block) instead of paying that.
 */
export function warmAudio(): void {
  output();
}

/** Browsers start audio suspended until a gesture: call from a key or click handler. */
export function unlockAudio(): void {
  const current = output();
  if (current?.context.state === "suspended") void current.context.resume();
}

function jitter(seed: number): () => number {
  let state = seed * 2654435761;
  return () => {
    state = Math.imul(state ^ (state >>> 15), 0x2c1b3c6d);
    state ^= state + Math.imul(state ^ (state >>> 7), 0x297a2d39);
    return ((state ^ (state >>> 14)) >>> 0) / 4294967296;
  };
}

async function render(layers: Layer[], take: number): Promise<AudioBuffer> {
  const seconds = layers.reduce((end, layer) => Math.max(end, (layer.delay ?? 0) + layer.decay), 0);
  const offline = new OfflineAudioContext(
    1,
    Math.max(64, Math.ceil(RATE * (seconds + 0.03))),
    RATE,
  );
  const rand = jitter(take + 1);
  for (const layer of layers) {
    // Each take differs a little: no two presses in a row sound identical.
    const freq = layer.freq * (1 + (rand() - 0.5) * 0.1);
    const decay = layer.decay * (1 + (rand() - 0.5) * 0.2);
    const start = layer.delay ?? 0;
    const gain = offline.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(layer.gain, start + 0.0015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + decay);
    gain.connect(offline.destination);
    if (layer.kind === "noise") {
      const length = Math.ceil(RATE * (decay + 0.01));
      const buffer = offline.createBuffer(1, length, RATE);
      const data = buffer.getChannelData(0);
      for (let index = 0; index < length; index++) data[index] = rand() * 2 - 1;
      const source = offline.createBufferSource();
      source.buffer = buffer;
      const filter = offline.createBiquadFilter();
      filter.type = layer.filter ?? "bandpass";
      filter.frequency.value = freq;
      filter.Q.value = layer.q;
      source.connect(filter).connect(gain);
      source.start(start);
    } else {
      const oscillator = offline.createOscillator();
      oscillator.type = layer.wave ?? "sine";
      oscillator.frequency.setValueAtTime(freq, start);
      if (layer.glide) {
        oscillator.frequency.exponentialRampToValueAtTime(
          layer.glide * (freq / layer.freq),
          start + decay,
        );
      }
      oscillator.connect(gain);
      oscillator.start(start);
      oscillator.stop(start + decay + 0.01);
    }
  }
  return offline.startRendering();
}

function layersFor(choice: SoundChoice, keyboard: KeyboardSound, key: SoundKey): Layer[] {
  if (choice !== "keyboard") return recipeOf(choice).layers;
  const recipe = KEYBOARD_RECIPES[keyboard];
  if (key === "enter" && recipe.enter) return recipe.enter;
  const shape = KEY_SHAPE[key];
  return recipe.layers.map((layer) => ({
    ...layer,
    freq: layer.freq * shape.freq,
    ...(layer.kind === "tone" && layer.glide && { glide: layer.glide * shape.freq }),
    decay: layer.decay * shape.decay,
    gain: layer.gain * shape.gain,
  }));
}

function cacheKey(choice: SoundChoice, keyboard: KeyboardSound, key: SoundKey): string {
  return choice === "keyboard" ? `${keyboard}:${key}` : choice;
}

function load(choice: SoundChoice, keyboard: KeyboardSound, key: SoundKey) {
  const id = cacheKey(choice, keyboard, key);
  const ready = takes.get(id);
  if (ready) return { id, ready };
  if (!pending.has(id)) {
    const layers = layersFor(choice, keyboard, key);
    const job = Promise.all(Array.from({ length: TAKES }, (_, take) => render(layers, take)));
    pending.set(id, job);
    void job.then(
      (buffers) => {
        takes.set(id, buffers);
        pending.delete(id);
      },
      () => {
        pending.delete(id);
      },
    );
  }
  return { id, ready: undefined, job: pending.get(id) };
}

/** Renders the sounds a test is likely to need first, before the first key. */
export function preloadSounds(settings: SoundSettings): void {
  if (typeof OfflineAudioContext === "undefined") return;
  for (const key of ["char", "space", "backspace", "enter"] as const) {
    load(settings.keys[key].sound, settings.keyboard, key);
  }
  if (settings.incorrect !== "key") load(settings.incorrect, settings.keyboard, "char");
  if (settings.correct !== "key") load(settings.correct, settings.keyboard, "char");
  // The other keys (Shift for every capital, Tab, Esc…) one at a time while the page is
  // idle: building a sound takes 15–25 ms, which on a keystroke is a dropped frame.
  const rest = (["shift", "tab", "capslock", "escape", "arrows"] as const).filter(
    (key) => settings.keys[key].on,
  );
  const next = () => {
    const key = rest.shift();
    if (!key) return;
    load(settings.keys[key].sound, settings.keyboard, key);
    whenIdle(next);
  };
  whenIdle(next);
}

function whenIdle(run: () => void): void {
  if (typeof window.requestIdleCallback === "function")
    window.requestIdleCallback(run, { timeout: 3000 });
  else window.setTimeout(run, 200);
}

function start(buffer: AudioBuffer, volume: number, rate: number, current: Chain): void {
  const { context, input } = current;
  const now = context.currentTime;
  while (voices.length >= MAX_VOICES) {
    const oldest = voices.shift();
    if (!oldest) break;
    oldest.gain.gain.setTargetAtTime(0, now, 0.006);
    oldest.source.stop(now + 0.04);
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  const gain = context.createGain();
  gain.gain.value = volume;
  source.connect(gain).connect(input);
  const voice = { source, gain };
  voices.push(voice);
  source.onended = () => {
    const index = voices.indexOf(voice);
    if (index !== -1) voices.splice(index, 1);
    gain.disconnect();
  };
  source.start(now);
}

function play(
  choice: SoundChoice,
  key: SoundKey,
  settings: SoundSettings,
  volume: number,
  { repeat = false }: { repeat?: boolean } = {},
): void {
  const current = output();
  if (!current || typeof OfflineAudioContext === "undefined") return;
  unlockAudio();
  current.shelf.gain.value = ((settings.intensity - 50) / 50) * 6;
  const loaded = load(choice, settings.keyboard, key);
  const variation = settings.variation / 100;
  const fire = (buffers: AudioBuffer[]) => {
    // A different take from the last one, then a small random change in pitch and level.
    const previous = lastTake.get(loaded.id) ?? -1;
    let take = Math.floor(Math.random() * buffers.length);
    if (variation > 0 && take === previous) take = (take + 1) % buffers.length;
    if (variation === 0) take = 0;
    lastTake.set(loaded.id, take);
    const buffer = buffers[take];
    if (!buffer) return;
    const rate =
      2 ** (settings.pitch / 12) *
      (1 + (Math.random() - 0.5) * 0.08 * variation) *
      (repeat ? 1.02 : 1);
    const level =
      volume *
      (0.55 + 0.9 * (settings.intensity / 100)) *
      (1 + (Math.random() - 0.5) * 0.3 * variation) *
      (repeat ? 0.55 : 1);
    start(buffer, Math.max(0, level), rate, current);
  };
  if (loaded.ready) fire(loaded.ready);
  else void loaded.job?.then(fire);
}

/** The sound of one key. `mistake` and `correct` apply to keys that type a character. */
export function playKey(
  key: SoundKey,
  settings: SoundSettings,
  { mistake = false, repeat = false }: { mistake?: boolean; repeat?: boolean } = {},
): void {
  const keySound = settings.keys[key];
  if (settings.silent || !keySound.on || settings.master <= 0) return;
  if (repeat && !settings.hold) return;
  const types = key === "char" || key === "space";
  let choice: SoundChoice = keySound.sound;
  if (types && mistake && settings.incorrect !== "key") choice = settings.incorrect;
  else if (types && !mistake && settings.correct !== "key" && key === "char")
    choice = settings.correct;
  const volume = (settings.master / 100) * (keySound.volume / 100);
  play(choice, key, settings, volume, { repeat });
}

/** The sound when a test ends. */
export function playCompletion(settings: SoundSettings): void {
  if (settings.silent || settings.completion === "off" || settings.master <= 0) return;
  play(settings.completion, "enter", settings, settings.master / 100);
}

/** A moment in a race, as a sound (see `SoundSettings.race`). */
export type RaceCue = "tick" | "go" | "pass" | "finish";
const RACE_CUES: Record<RaceCue, { sound: SoundChoice; volume: number }> = {
  tick: { sound: "digital-blip", volume: 0.7 },
  go: { sound: "futuristic-pulse", volume: 0.9 },
  pass: { sound: "soft-pop", volume: 0.6 },
  finish: { sound: "sci-fi-confirm", volume: 1 },
};

export function playRaceCue(cue: RaceCue, settings: SoundSettings): void {
  if (!settings.race || settings.silent || settings.master <= 0) return;
  const { sound, volume } = RACE_CUES[cue];
  play(sound, "enter", settings, (settings.master / 100) * volume);
}

/** A preview in the settings: a keyboard, a key's sound, or any single sound. */
export function previewSound(
  settings: SoundSettings,
  sound: SoundChoice | { keyboard: KeyboardSound },
  key: SoundKey = "char",
  volume = 100,
): void {
  const master = Math.max(settings.master, 30) / 100;
  if (typeof sound === "object") {
    play("keyboard", key, { ...settings, keyboard: sound.keyboard }, master * (volume / 100));
  } else {
    play(sound, key, settings, master * (volume / 100));
  }
}
