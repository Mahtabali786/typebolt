/**
 * Keypress sounds synthesised with the Web Audio API (no audio files to download).
 * The AudioContext is created lazily on the first keystroke, which browsers require to
 * follow a user gesture.
 */

export const SOUND_STYLES = ["click", "soft", "typewriter"] as const;
export type SoundStyle = (typeof SOUND_STYLES)[number];

export interface SoundOptions {
  style: SoundStyle;
  /** 0..1 */
  volume: number;
  errorSound: boolean;
}

let context: AudioContext | undefined;
let noise: AudioBuffer | undefined;

function audio(): AudioContext | undefined {
  if (typeof window === "undefined" || !("AudioContext" in window)) return undefined;
  context ??= new AudioContext();
  if (context.state === "suspended") void context.resume();
  return context;
}

function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noise) return noise;
  noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.05), ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let index = 0; index < data.length; index++) data[index] = Math.random() * 2 - 1;
  return noise;
}

function envelope(ctx: AudioContext, peak: number, duration: number): GainNode {
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  gain.gain.setValueAtTime(peak, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  gain.connect(ctx.destination);
  return gain;
}

function burst(ctx: AudioContext, volume: number, frequency: number, duration: number): void {
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = frequency * (0.9 + Math.random() * 0.2); // slight variation per key
  filter.Q.value = 1.2;
  source.connect(filter).connect(envelope(ctx, volume, duration));
  source.start();
  source.stop(ctx.currentTime + duration);
}

function tone(
  ctx: AudioContext,
  volume: number,
  frequency: number,
  duration: number,
  type: OscillatorType,
): void {
  const oscillator = ctx.createOscillator();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  oscillator.connect(envelope(ctx, volume, duration));
  oscillator.start();
  oscillator.stop(ctx.currentTime + duration);
}

/** Plays the sound for one keystroke; `mistake` uses the error sound when enabled. */
export function playKeySound(mistake: boolean, options: SoundOptions): void {
  const ctx = audio();
  if (!ctx || options.volume <= 0) return;
  const volume = Math.min(1, options.volume) * 0.6;

  if (mistake && options.errorSound) {
    tone(ctx, volume * 0.5, 150, 0.09, "square");
    return;
  }
  switch (options.style) {
    case "click":
      burst(ctx, volume, 3200, 0.03);
      break;
    case "soft":
      tone(ctx, volume * 0.5, 420, 0.05, "sine");
      break;
    case "typewriter":
      burst(ctx, volume, 1800, 0.05);
      tone(ctx, volume * 0.3, 110, 0.06, "triangle");
      break;
  }
}
