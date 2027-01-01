/**
 * The sounds of the war, made on the spot instead of downloaded. Nothing plays
 * until somebody turns them on.
 */
import type { Ammo } from "@/lib/ammo";

type Listener = () => void;

const KEY = "ms_sound_v1";
/** How long a missile flies, as in lib/globe.ts. */
const FLIGHT_S = 1;
/** Everybody else's attacks: heard, but from far away. */
const FAR = 0.22;
const FAR_GAP_MS = 350;

const listeners = new Set<Listener>();
let isOn: boolean | null = null;
let context: AudioContext | null = null;
let output: AudioNode | null = null;
let noise: AudioBuffer | null = null;
let lastFar = 0;

export function isSoundOn(): boolean {
  if (isOn === null) {
    try {
      isOn = window.localStorage.getItem(KEY) === "on";
    } catch {
      isOn = false;
    }
  }
  return isOn;
}

export function subscribeSound(listener: Listener) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Browsers only let a tap start it, so call this from one. */
export function wakeSound() {
  if (!isSoundOn()) return;
  try {
    if (!context) {
      context = new AudioContext();
      // Many at once stay below what a phone's speaker can take.
      const limiter = context.createDynamicsCompressor();
      const volume = context.createGain();
      volume.gain.value = 0.6;
      volume.connect(limiter).connect(context.destination);
      output = volume;
      noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i += 1) samples[i] = Math.random() * 2 - 1;
    }
    if (context.state !== "running") void context.resume().catch(() => undefined);
  } catch {
    context = null;
  }
}

export function toggleSound() {
  isOn = !isSoundOn();
  try {
    window.localStorage.setItem(KEY, isOn ? "on" : "off");
  } catch {
    // Private mode: it lasts for this visit.
  }
  if (isOn) {
    wakeSound();
    playBoom(0, 0.5);
  } else {
    void context?.suspend().catch(() => undefined);
  }
  listeners.forEach((listener) => listener());
}

const canPlay = () =>
  isSoundOn() &&
  context?.state !== "suspended" &&
  document.visibilityState === "visible";

/** Noise through a filter that slides from one pitch to another. */
function playNoise(
  at: number,
  seconds: number,
  type: BiquadFilterType,
  [from, to]: readonly [number, number],
  [start, peak]: readonly [number, number],
) {
  if (!context || !output || !noise) return;
  const source = context.createBufferSource();
  source.buffer = noise;
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + seconds);
  const gain = context.createGain();
  gain.gain.setValueAtTime(Math.max(0.0001, start), at);
  gain.gain.exponentialRampToValueAtTime(peak, at + seconds * 0.1);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  source.connect(filter).connect(gain).connect(output);
  source.start(at, Math.random());
  source.stop(at + seconds);
}

function playTone(
  at: number,
  seconds: number,
  type: OscillatorType,
  [from, to]: readonly [number, number],
  loudness: number,
) {
  if (!context || !output) return;
  const tone = context.createOscillator();
  tone.type = type;
  tone.frequency.setValueAtTime(from, at);
  tone.frequency.exponentialRampToValueAtTime(to, at + seconds);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(loudness, at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  tone.connect(gain).connect(output);
  tone.start(at);
  tone.stop(at + seconds);
}

function playBoom(delay: number, loudness: number) {
  if (!context) return;
  const at = context.currentTime + delay;
  playNoise(at, 0.12, "highpass", [1_800, 900], [loudness * 0.5, loudness * 0.4]);
  playNoise(at, 1.1, "lowpass", [1_400, 70], [loudness, loudness * 0.9]);
  playTone(at, 0.6, "sine", [150, 38], loudness);
}

/** Something soft: a slap, and what is left of it running down. */
function playSplat(delay: number, loudness: number) {
  if (!context) return;
  const at = context.currentTime + delay;
  playNoise(at, 0.09, "bandpass", [1_600, 500], [loudness * 0.7, loudness]);
  playTone(at, 0.16, "sine", [210, 60], loudness * 0.9);
  playNoise(at + 0.07, 0.38, "lowpass", [900, 160], [loudness * 0.3, loudness * 0.7]);
  playTone(at + 0.13, 0.2, "triangle", [120, 330], loudness * 0.3);
}

function playCluck(delay: number, loudness: number) {
  if (!context) return;
  const at = context.currentTime + delay;
  [0, 0.13, 0.26].forEach((later) => {
    playTone(at + later, 0.08, "sawtooth", [620, 420], loudness * 0.3);
  });
  playTone(at + 0.4, 0.3, "sawtooth", [520, 980], loudness * 0.35);
}

/** Whatever was thrown leaves now and lands when the globe shows it. */
export function playStrike(isOwn: boolean, ammo: Ammo = "rocket") {
  if (!canPlay() || !context) return;
  const loudness = isOwn ? 1 : FAR;
  if (!isOwn) {
    const now = performance.now();
    if (now - lastFar < FAR_GAP_MS) return;
    lastFar = now;
  } else {
    playNoise(context.currentTime, FLIGHT_S, "bandpass", [350, 2_600], [0.05, 0.35]);
  }
  if (ammo === "rocket") {
    playBoom(FLIGHT_S, loudness);
    return;
  }
  playSplat(FLIGHT_S, loudness);
  if (ammo === "chicken") playCluck(FLIGHT_S + 0.12, loudness);
}

/** Two bright notes when the crown is won, two falling ones when it is lost. */
export function playCrown(isGood: boolean) {
  if (!canPlay() || !context) return;
  const at = context.currentTime;
  (isGood ? [659.25, 987.77] : [392, 293.66]).forEach((pitch, i) => {
    playTone(at + i * 0.13, 0.5, "triangle", [pitch, pitch], 0.3);
  });
}

/** Loaded: a click and a short rise. It calls people back, so it is louder than
    a strike far away. */
export function playReady() {
  if (!canPlay() || !context) return;
  const at = context.currentTime;
  playNoise(at, 0.06, "highpass", [2_400, 1_800], [0.3, 0.4]);
  playTone(at + 0.05, 0.22, "triangle", [440, 880], 0.5);
}

/** The last minute of an hour. */
export function playAlarm() {
  if (!canPlay() || !context) return;
  const at = context.currentTime;
  [0, 0.22, 0.44].forEach((delay) => {
    playTone(at + delay, 0.16, "square", [880, 880], 0.2);
  });
}

/** A short fanfare, then the fireworks. */
export function playVictory() {
  if (!canPlay() || !context) return;
  const at = context.currentTime + 0.1;
  [392, 523.25, 659.25, 783.99].forEach((pitch, i) => {
    const length = i === 3 ? 0.9 : 0.24;
    playTone(at + i * 0.15, length, "triangle", [pitch, pitch], 0.35);
    playTone(at + i * 0.15, length, "sine", [pitch * 2, pitch * 2], 0.1);
  });
  for (let i = 0; i < 9; i += 1) playBoom(0.9 + i * 0.48 + Math.random() * 0.2, 0.18);
}
