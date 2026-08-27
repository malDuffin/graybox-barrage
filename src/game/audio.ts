import type { ModeId } from "./catalog";

let ctx: AudioContext | null = null;
let unlocked = false;
let enabled = true;
let timer: number | null = null;
let nextTime = 0;
let step = 0;
let current: ThemeId = "hangar";
let musicGain: GainNode | null = null;
let sfxGain: GainNode | null = null;
let master: DynamicsCompressorNode | null = null;
let delay: DelayNode | null = null;
let delayGain: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let lastSig = "";
let padOsc: OscillatorNode[] = [];
let padGain: GainNode | null = null;

const MUSIC_KEY = "barrage-music";

export type ThemeId =
  | "hangar"
  | "horizon"
  | "horizonBoss"
  | "skyfire"
  | "skyfireBoss"
  | "curtain"
  | "curtainBoss"
  | "lattice"
  | "latticeBoss"
  | "wordplay"
  | "wordplayBoss"
  | "tiltspin"
  | "tiltspinBoss"
  | "afterburn"
  | "afterburnBoss";

type Song = {
  bpm: number;
  swing: number;
  gain: number;
  pad?: number[];
  bass: number[][];
  lead: number[][];
  arp: number[][];
  drums: string[];
};

function loadEnabled() {
  try {
    const v = localStorage.getItem(MUSIC_KEY);
    if (v === "0") enabled = false;
    if (v === "1") enabled = true;
  } catch {
    /* ignore */
  }
}

if (typeof window !== "undefined") loadEnabled();

function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createDynamicsCompressor();
    master.threshold.value = -18;
    master.knee.value = 12;
    master.ratio.value = 3.2;
    master.attack.value = 0.004;
    master.release.value = 0.18;
    master.connect(ctx.destination);

    musicGain = ctx.createGain();
    musicGain.gain.value = 0.0001;
    musicGain.connect(master);

    sfxGain = ctx.createGain();
    sfxGain.gain.value = 0.9;
    sfxGain.connect(master);

    delay = ctx.createDelay(0.5);
    delay.delayTime.value = 0.21;
    delayGain = ctx.createGain();
    delayGain.gain.value = 0.28;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    delay.connect(delayGain);
    delayGain.connect(musicGain);
    delay.connect(fb);
    fb.connect(delay);

    const buf = ctx.createBuffer(1, ctx.sampleRate * 0.35, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noiseBuf = buf;
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function unlockAudio() {
  unlocked = true;
  ac();
}

export function isMusicEnabled() {
  return enabled;
}

export function setMusicEnabled(on: boolean) {
  enabled = on;
  try {
    localStorage.setItem(MUSIC_KEY, on ? "1" : "0");
  } catch {
    /* ignore */
  }
  if (!on) stopScheduler(true);
  else {
    lastSig = "";
    if (unlocked) ac();
  }
}

function hz(midi: number) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function env(g: GainNode, t: number, peak: number, atk: number, dur: number) {
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

function tone(
  type: OscillatorType,
  freq: number,
  t: number,
  dur: number,
  peak: number,
  dest: AudioNode,
  slide = 0,
) {
  const c = ctx;
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(20, freq), t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  env(g, t, peak, 0.006, dur);
  o.connect(g);
  g.connect(dest);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(t: number, dur: number, peak: number, hp: number, dest: AudioNode) {
  const c = ctx;
  if (!c || !noiseBuf) return;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = "highpass";
  f.frequency.value = hp;
  const g = c.createGain();
  env(g, t, peak, 0.004, dur);
  src.connect(f);
  f.connect(g);
  g.connect(dest);
  src.start(t);
  src.stop(t + dur + 0.02);
}

function kick(t: number) {
  if (!musicGain) return;
  tone("sine", 148, t, 0.16, 0.55, musicGain, -108);
  tone("triangle", 70, t, 0.12, 0.22, musicGain, -30);
  noise(t, 0.04, 0.12, 800, musicGain);
  musicGain.gain.setValueAtTime(musicGain.gain.value * 0.72, t);
  musicGain.gain.exponentialRampToValueAtTime(Math.max(0.0002, songGain()), t + 0.09);
}

function snare(t: number) {
  if (!musicGain) return;
  noise(t, 0.14, 0.28, 1400, musicGain);
  tone("triangle", 196, t, 0.08, 0.12, musicGain, -80);
}

function hat(t: number, open = false) {
  if (!musicGain) return;
  noise(t, open ? 0.16 : 0.04, open ? 0.09 : 0.055, open ? 4200 : 7000, musicGain);
}

function crash(t: number) {
  if (!musicGain) return;
  noise(t, 0.55, 0.16, 1800, musicGain);
  tone("sine", 320, t, 0.3, 0.06, musicGain, -180);
}

function tom(t: number) {
  if (!musicGain) return;
  tone("sine", 160, t, 0.14, 0.22, musicGain, -70);
}

function drum(ch: string, t: number) {
  if (ch === "k") kick(t);
  else if (ch === "s") snare(t);
  else if (ch === "h") hat(t, false);
  else if (ch === "o") hat(t, true);
  else if (ch === "c") crash(t);
  else if (ch === "t") tom(t);
}

function bassNote(midi: number, t: number, stepDur: number) {
  if (!musicGain || midi <= 0) return;
  const f = hz(midi);
  tone("triangle", f, t, stepDur * 1.7, 0.2, musicGain);
  tone("square", f * 0.5, t, stepDur * 1.4, 0.14, musicGain);
}

function leadNote(midi: number, t: number, stepDur: number, harm = false) {
  if (!musicGain || !delay || midi <= 0) return;
  const f = hz(midi);
  tone("square", f, t, stepDur * 1.6, 0.11, musicGain);
  tone("square", f, t, stepDur * 1.6, 0.045, delay);
  if (harm) tone("square", f * 1.5, t, stepDur * 1.2, 0.04, delay);
}

function arpNote(midi: number, t: number, stepDur: number, pan: number) {
  const c = ctx;
  if (!c || !musicGain || midi <= 0) return;
  const p = c.createStereoPanner();
  p.pan.setValueAtTime(pan, t);
  p.connect(musicGain);
  tone("square", hz(midi), t, stepDur * 0.85, 0.055, p);
}

function beep(freq: number, dur: number, type: OscillatorType, gain = 0.05, slide = 0) {
  const c = ac();
  if (!c || !sfxGain) return;
  tone(type, freq, c.currentTime, dur, gain, sfxGain, slide);
}

export const sfx = {
  shoot: () => beep(680 + Math.random() * 40, 0.05, "square", 0.028, -220),
  hit: () => beep(180 + Math.random() * 40, 0.07, "sawtooth", 0.04, -80),
  boom: () => {
    const c = ac();
    if (!c || !sfxGain) return;
    noise(c.currentTime, 0.28, 0.2, 400, sfxGain);
    beep(90, 0.28, "triangle", 0.07, -50);
  },
  hurt: () => beep(140, 0.22, "sawtooth", 0.06, -90),
  word: () => beep(520, 0.18, "triangle", 0.05, 180),
  bomb: () => {
    const c = ac();
    if (!c || !sfxGain || !musicGain) return;
    noise(c.currentTime, 0.42, 0.24, 300, sfxGain);
    beep(70, 0.4, "sine", 0.08, -30);
    const now = c.currentTime;
    musicGain.gain.setTargetAtTime(0.04, now, 0.02);
    musicGain.gain.setTargetAtTime(songGain(), now + 0.35, 0.12);
  },
};

export function playSting(kind: "clear" | "over" | "start" | "boss") {
  const c = ac();
  if (!c || !sfxGain || !enabled) return;
  const t = c.currentTime + 0.02;
  const lines: Record<typeof kind, number[]> = {
    start: [57, 64, 69, 76],
    clear: [60, 64, 67, 72, 79],
    over: [64, 60, 57, 53, 45],
    boss: [45, 52, 57, 52, 45, 57, 64, 69, 76],
  };
  const gap = kind === "boss" ? 0.07 : 0.11;
  lines[kind].forEach((n, i) => {
    tone("square", hz(n), t + i * gap, kind === "boss" ? 0.12 : 0.16, 0.11, sfxGain!);
    if (delay) tone("square", hz(n), t + i * gap, 0.16, 0.045, delay);
  });
  if (kind === "boss") {
    noise(t, 0.55, 0.18, 500, sfxGain);
    tone("sawtooth", 110, t, 0.6, 0.08, sfxGain, 80);
  }
}

/* midi helpers: A2=45 C3=48 E3=52 A3=57 C4=60 E4=64 A4=69 C5=72 E5=76 A5=81 */

const R = 0;

const SONGS: Record<ThemeId, Song> = {
  hangar: {
    bpm: 102,
    swing: 0.08,
    gain: 0.16,
    pad: [45, 52],
    bass: [
      [45, R, R, R, 45, R, 52, R, 45, R, R, R, 48, R, 52, R],
      [41, R, R, R, 41, R, 48, R, 43, R, R, R, 43, R, 50, R],
      [45, R, 45, R, 52, R, 57, R, 45, R, R, R, 48, R, 43, R],
      [38, R, R, R, 41, R, 43, R, 45, R, 45, R, 52, R, 57, R],
    ],
    lead: [
      [69, R, R, 72, 76, R, 74, R, 72, R, R, 69, 67, R, 64, R],
      [69, R, 72, R, 76, R, R, 81, 79, R, 76, R, 74, R, 72, R],
      [64, R, R, 67, 69, R, 72, R, 76, R, 74, 72, 69, R, R, R],
      [81, R, 79, R, 76, R, 72, R, 74, R, 76, R, 69, R, R, R],
    ],
    arp: [
      [57, 64, 69, 64, 57, 64, 72, 64, 57, 64, 69, 64, 60, 67, 72, 67],
      [53, 60, 65, 60, 53, 60, 69, 60, 55, 62, 67, 62, 55, 62, 71, 62],
      [57, 64, 69, 64, 60, 67, 72, 67, 57, 64, 69, 64, 55, 62, 67, 62],
      [50, 57, 62, 57, 53, 60, 65, 60, 55, 62, 67, 62, 57, 64, 69, 64],
    ],
    drums: ["k...h...s...h.h", "k...h...s...h.o", "k...h...s...h.h", "k.h.s...k.s.c.."],
  },
  horizon: {
    bpm: 154,
    swing: 0.04,
    gain: 0.24,
    pad: [45, 52],
    bass: [
      [45, R, 45, R, 45, 57, 40, R, 45, R, 45, R, 52, R, 48, R],
      [43, R, 43, R, 43, 55, 38, R, 43, R, 43, R, 50, R, 47, R],
      [41, R, 41, R, 41, 53, 36, R, 41, R, 48, R, 53, R, 48, R],
      [40, R, 40, 52, 40, R, 47, R, 45, R, 45, 57, 52, R, 40, R],
    ],
    lead: [
      [69, R, 72, 76, 81, R, 79, 76, 74, R, 76, 79, 76, 72, 69, R],
      [67, R, 71, 74, 79, R, 76, 74, 72, R, 74, 76, 72, 67, 64, R],
      [72, R, 76, 79, 84, R, 81, 79, 77, R, 76, 72, 69, R, 67, R],
      [81, 79, 76, R, 74, 72, 69, R, 72, 76, 81, 84, 81, R, R, R],
    ],
    arp: [
      [57, 64, 69, 72, 57, 64, 69, 76, 57, 64, 69, 72, 60, 67, 72, 76],
      [55, 62, 67, 71, 55, 62, 67, 74, 55, 62, 67, 71, 59, 67, 71, 74],
      [53, 60, 65, 69, 53, 60, 65, 72, 53, 60, 65, 69, 57, 65, 69, 72],
      [52, 59, 64, 67, 52, 59, 64, 71, 57, 64, 69, 72, 52, 64, 69, 76],
    ],
    drums: ["k.h.s.h.k.h.s.h", "k.h.s.h.k.k.s.o", "k.h.s.h.k.h.s.h", "k.t.s.k.h.s.s.c"],
  },
  skyfire: {
    bpm: 148,
    swing: 0.02,
    gain: 0.24,
    bass: [
      [40, R, 40, 40, 47, R, 40, R, 40, R, 52, 40, 47, R, 43, R],
      [38, R, 38, 38, 45, R, 38, R, 43, R, 43, 43, 50, R, 47, R],
      [36, R, 36, 36, 43, R, 36, R, 41, R, 41, 48, 41, R, 36, R],
      [40, R, 40, 52, 47, R, 40, R, 38, R, 38, 45, 43, R, 40, R],
    ],
    lead: [
      [76, R, 79, 76, 71, R, 67, R, 71, 74, 76, R, 79, R, 83, R],
      [74, R, 76, 74, 71, R, 67, R, 69, 71, 74, R, 76, R, 79, R],
      [72, R, 76, 79, 84, R, 79, 76, 72, R, 69, 67, 64, R, R, R],
      [83, 79, 76, R, 79, 76, 71, R, 76, 74, 71, 67, 71, R, R, R],
    ],
    arp: [
      [52, 59, 64, 67, 52, 59, 64, 71, 52, 59, 64, 67, 55, 62, 67, 71],
      [50, 57, 62, 66, 50, 57, 62, 69, 55, 62, 67, 71, 55, 62, 67, 74],
      [48, 55, 60, 64, 48, 55, 60, 67, 53, 60, 65, 69, 53, 60, 65, 72],
      [52, 59, 64, 71, 52, 59, 64, 67, 50, 57, 62, 69, 52, 59, 64, 76],
    ],
    drums: ["k.h.s.h.k.h.s.s", "k.h.s.h.k.k.s.h", "k.h.s.h.k.h.s.o", "k.s.k.s.ttt.c.."],
  },
  curtain: {
    bpm: 176,
    swing: 0,
    gain: 0.22,
    bass: [
      [42, 42, R, 42, 49, R, 42, 42, 42, R, 54, 42, 49, R, 47, 42],
      [40, 40, R, 40, 47, R, 40, 40, 45, R, 45, 45, 52, R, 49, 45],
      [38, 38, R, 38, 45, R, 38, 38, 43, R, 43, 50, 43, R, 38, 43],
      [42, 42, 54, 42, 49, R, 42, 47, 40, 40, 52, 40, 42, 42, 49, 54],
    ],
    lead: [
      [78, 81, 78, 73, 78, R, 81, 85, 81, 78, 73, R, 78, 81, 85, 90],
      [76, 79, 76, 71, 76, R, 79, 83, 79, 76, 71, R, 74, 76, 79, 83],
      [73, 76, 81, 76, 73, R, 69, 73, 76, R, 81, 78, 73, R, R, R],
      [90, 85, 81, 78, 85, 81, 78, 73, 81, 78, 73, 69, 73, R, 78, R],
    ],
    arp: [
      [54, 61, 66, 73, 54, 61, 66, 78, 54, 61, 66, 73, 57, 66, 73, 78],
      [52, 59, 64, 71, 52, 59, 64, 76, 57, 64, 69, 76, 57, 64, 69, 81],
      [50, 57, 62, 69, 50, 57, 62, 73, 55, 62, 67, 74, 55, 62, 67, 79],
      [54, 61, 66, 73, 66, 73, 78, 85, 52, 59, 64, 71, 54, 66, 73, 90],
    ],
    drums: ["k.hkh.sh.k.h.sho", "k.hkh.sh.k.k.s.h", "k.hkh.sh.k.h.s.o", "kk.h.s.k.s.s.s.c"],
  },
  lattice: {
    bpm: 118,
    swing: 0.06,
    gain: 0.23,
    bass: [
      [48, R, R, R, 48, R, 55, R, 48, R, R, R, 43, R, 48, R],
      [46, R, R, R, 46, R, 53, R, 48, R, R, R, 43, R, 41, R],
      [48, R, 48, R, 55, R, 48, R, 51, R, R, R, 48, R, 43, R],
      [41, R, R, R, 43, R, 46, R, 48, R, 48, R, 55, R, 60, R],
    ],
    lead: [
      [79, R, R, R, 77, R, R, R, 76, R, R, R, 74, R, R, R],
      [79, R, R, 77, 76, R, R, 74, 72, R, R, R, 71, R, R, R],
      [72, R, 76, R, 79, R, 84, R, 79, R, 76, R, 72, R, R, R],
      [84, R, 79, R, 76, R, 72, R, 74, R, 76, R, 67, R, R, R],
    ],
    arp: [
      [60, 67, 72, 67, 60, 67, 76, 67, 60, 67, 72, 67, 55, 62, 67, 62],
      [58, 65, 70, 65, 58, 65, 74, 65, 60, 67, 72, 67, 55, 62, 67, 62],
      [60, 64, 67, 72, 60, 64, 67, 76, 63, 67, 70, 75, 60, 67, 72, 79],
      [53, 60, 65, 72, 55, 62, 67, 74, 60, 67, 72, 79, 55, 67, 72, 84],
    ],
    drums: ["k...s...k...s...", "k...s...k.k.s...", "k.h.s.h.k...s.h", "k...s.k.s...c..."],
  },
  wordplay: {
    bpm: 132,
    swing: 0.1,
    gain: 0.22,
    bass: [
      [48, R, 55, R, 48, R, 60, R, 48, R, 55, R, 53, R, 55, R],
      [53, R, 60, R, 53, R, 65, R, 50, R, 57, R, 55, R, 50, R],
      [48, R, 52, R, 55, R, 60, R, 47, R, 50, R, 55, R, 59, R],
      [48, R, 48, 55, 60, R, 55, R, 53, R, 50, R, 48, R, R, R],
    ],
    lead: [
      [72, 76, 79, 84, 79, R, 76, R, 74, 76, 77, 74, 72, R, R, R],
      [77, 81, 84, 89, 84, R, 81, R, 79, 81, 84, 79, 76, R, R, R],
      [72, R, 76, 79, 84, R, 83, 84, 86, R, 84, 79, 76, R, 72, R],
      [84, 79, 76, 72, 79, 76, 72, 67, 72, R, 76, R, 72, R, R, R],
    ],
    arp: [
      [60, 64, 67, 72, 60, 64, 67, 76, 60, 64, 67, 72, 58, 65, 70, 74],
      [65, 69, 72, 77, 65, 69, 72, 81, 62, 69, 74, 77, 62, 67, 74, 79],
      [60, 67, 72, 76, 60, 67, 72, 79, 59, 67, 71, 76, 59, 67, 71, 79],
      [60, 64, 67, 72, 67, 72, 76, 84, 58, 65, 70, 77, 55, 67, 72, 79],
    ],
    drums: ["k.h.s.h.k.h.s.o", "k.h.s.h.k.k.s.h", "k.h.s.h.k.h.s.h", "k.h.s.k.t.s.c.."],
  },
  tiltspin: {
    bpm: 156,
    swing: 0.05,
    gain: 0.23,
    bass: [
      [46, R, 46, 53, 46, R, 58, R, 46, 46, 53, R, 51, R, 46, R],
      [44, R, 44, 51, 44, R, 56, R, 49, R, 49, 56, 53, R, 49, R],
      [41, R, 41, 48, 41, R, 53, R, 46, R, 46, 53, 51, R, 44, R],
      [46, 46, 58, 46, 53, R, 46, 51, 44, R, 44, 51, 46, R, 53, 58],
    ],
    lead: [
      [70, R, 73, 77, 82, R, 77, 73, 70, R, 75, 77, 82, 85, 82, R],
      [68, R, 72, 75, 80, R, 75, 72, 73, 75, 77, R, 80, R, 82, R],
      [77, 82, 85, R, 82, 77, 73, R, 75, R, 77, 80, 77, 73, 70, R],
      [82, 85, 89, 85, 82, 77, 73, 70, 77, R, 82, R, 70, R, R, R],
    ],
    arp: [
      [58, 65, 70, 73, 58, 65, 70, 77, 58, 65, 70, 73, 63, 70, 75, 82],
      [56, 63, 68, 72, 56, 63, 68, 75, 61, 68, 73, 77, 61, 68, 73, 80],
      [53, 60, 65, 68, 53, 60, 65, 73, 58, 65, 70, 77, 56, 63, 68, 75],
      [58, 65, 70, 77, 70, 77, 82, 89, 56, 63, 68, 75, 58, 70, 77, 82],
    ],
    drums: ["k.h.s.h.k.h.sho", "k.h.s.h.k.k.s.h", "k.h.s.o.k.h.s.h", "k.t.k.s.h.s.s.c"],
  },
  afterburn: {
    bpm: 164,
    swing: 0.03,
    gain: 0.24,
    bass: [
      [38, R, 38, 38, 45, R, 38, 50, 38, R, 38, 45, 38, R, 43, R],
      [36, R, 36, 36, 43, R, 36, 48, 41, R, 41, 41, 48, R, 45, R],
      [33, R, 33, 33, 40, R, 33, 45, 38, R, 38, 45, 43, R, 38, R],
      [38, 38, 50, 38, 45, R, 38, 43, 36, R, 36, 43, 38, 38, 45, 50],
    ],
    lead: [
      [74, R, 77, 81, 86, R, 81, 77, 74, 76, 77, R, 81, R, 86, R],
      [72, R, 76, 79, 84, R, 79, 76, 77, 79, 81, R, 84, R, 86, R],
      [69, 74, 77, 81, 86, 81, 77, 74, 72, R, 69, 67, 65, R, R, R],
      [86, 81, 77, 74, 81, 77, 74, 69, 74, R, 77, 81, 74, R, R, R],
    ],
    arp: [
      [50, 57, 62, 69, 50, 57, 62, 74, 50, 57, 62, 69, 53, 62, 69, 74],
      [48, 55, 60, 67, 48, 55, 60, 72, 53, 60, 65, 72, 53, 60, 65, 77],
      [45, 52, 57, 64, 45, 52, 57, 69, 50, 57, 62, 69, 48, 55, 60, 67],
      [50, 57, 62, 69, 62, 69, 74, 81, 48, 55, 60, 67, 50, 62, 69, 86],
    ],
    drums: ["k.h.s.h.k.h.s.h", "k.h.s.h.k.k.sho", "k.h.s.h.k.h.s.o", "kk.h.s.t.s.s.c."],
  },
  horizonBoss: {
    bpm: 168,
    swing: 0.02,
    gain: 0.27,
    pad: [45, 48, 52],
    bass: [
      [45, 45, 45, 57, 45, 44, 45, 52, 45, 45, 57, 45, 48, 45, 52, 40],
      [43, 43, 43, 55, 43, 42, 43, 50, 43, 43, 55, 43, 47, 43, 50, 38],
      [41, 41, 53, 41, 41, 40, 41, 48, 36, 36, 48, 36, 41, 48, 53, 57],
      [40, 40, 52, 40, 47, 40, 52, 40, 45, 45, 45, 57, 52, 48, 45, 40],
    ],
    lead: [
      [69, 68, 69, 72, 76, R, 81, 80, 81, 79, 76, R, 74, 76, 79, 81],
      [67, 66, 67, 71, 74, R, 79, 78, 79, 76, 74, R, 72, 74, 76, 79],
      [72, 71, 72, 76, 81, 84, 81, 79, 77, 76, 74, 72, 69, 67, 69, R],
      [81, 80, 81, 84, 88, 84, 81, 79, 76, R, 81, 76, 69, R, 57, R],
    ],
    arp: [
      [57, 64, 69, 76, 57, 64, 72, 81, 57, 64, 69, 76, 60, 67, 72, 81],
      [55, 62, 67, 74, 55, 62, 71, 79, 55, 62, 67, 74, 59, 67, 71, 79],
      [53, 60, 65, 72, 53, 60, 69, 77, 48, 57, 65, 72, 53, 60, 69, 77],
      [52, 59, 64, 71, 52, 64, 71, 76, 57, 64, 69, 81, 52, 64, 76, 88],
    ],
    drums: ["kk.h.s.h.kk.h.sho", "k.h.s.h.kk.k.s.h", "kk.h.s.o.k.h.s.h", "k.t.s.k.s.s.s.c"],
  },
  skyfireBoss: {
    bpm: 166,
    swing: 0,
    gain: 0.27,
    bass: [
      [40, 40, 40, 52, 47, 40, 40, 43, 40, 40, 52, 40, 47, 43, 40, 35],
      [38, 38, 38, 50, 45, 38, 38, 41, 43, 43, 43, 55, 50, 47, 43, 38],
      [36, 36, 48, 36, 43, 36, 36, 40, 41, 41, 53, 41, 48, 41, 36, 41],
      [40, 40, 52, 47, 40, 40, 35, 40, 38, 38, 50, 43, 40, 47, 52, 59],
    ],
    lead: [
      [76, 75, 76, 79, 83, R, 79, 76, 71, 67, 71, 74, 76, 79, 83, 86],
      [74, 73, 74, 76, 79, R, 76, 74, 71, 67, 69, 71, 74, 76, 79, 83],
      [72, 76, 79, 84, 88, 84, 79, 76, 72, 71, 69, 67, 64, 67, 71, R],
      [83, 86, 83, 79, 83, 79, 76, 71, 76, 74, 71, 67, 71, R, 64, R],
    ],
    arp: [
      [52, 59, 64, 71, 52, 59, 67, 76, 52, 59, 64, 71, 55, 64, 71, 79],
      [50, 57, 62, 69, 50, 57, 66, 74, 55, 62, 67, 74, 55, 62, 71, 79],
      [48, 55, 60, 67, 48, 55, 64, 72, 53, 60, 65, 72, 53, 60, 69, 77],
      [52, 59, 64, 71, 59, 67, 76, 83, 50, 57, 62, 74, 52, 64, 71, 86],
    ],
    drums: ["k.h.s.s.k.h.s.s", "kk.h.s.h.k.k.s.h", "k.h.s.s.k.h.s.o", "k.s.k.s.ttt.c.."],
  },
  curtainBoss: {
    bpm: 192,
    swing: 0,
    gain: 0.25,
    bass: [
      [42, 42, 42, 54, 49, 42, 42, 47, 42, 42, 54, 42, 49, 47, 42, 37],
      [40, 40, 40, 52, 47, 40, 40, 45, 45, 45, 57, 45, 52, 49, 45, 40],
      [38, 38, 50, 38, 45, 38, 38, 43, 43, 43, 55, 43, 50, 43, 38, 43],
      [42, 42, 54, 49, 42, 47, 54, 42, 40, 40, 52, 40, 42, 49, 54, 61],
    ],
    lead: [
      [78, 77, 78, 81, 85, 78, 81, 90, 85, 81, 78, 73, 78, 81, 85, 90],
      [76, 75, 76, 79, 83, 76, 79, 88, 83, 79, 76, 71, 74, 76, 79, 85],
      [73, 76, 81, 85, 90, 85, 81, 78, 73, 69, 73, 78, 81, 78, 73, R],
      [90, 85, 81, 78, 85, 81, 78, 73, 81, 78, 73, 69, 66, 73, 78, 85],
    ],
    arp: [
      [54, 61, 66, 73, 54, 66, 73, 78, 54, 61, 66, 78, 57, 66, 73, 85],
      [52, 59, 64, 71, 52, 64, 71, 76, 57, 64, 69, 81, 57, 69, 76, 88],
      [50, 57, 62, 69, 50, 62, 69, 73, 55, 62, 67, 79, 55, 67, 74, 86],
      [54, 61, 66, 78, 66, 73, 78, 90, 52, 64, 71, 83, 54, 66, 78, 90],
    ],
    drums: ["k.hkh.shkk.h.sho", "kk.hkh.sh.k.k.s.h", "k.hkh.sh.k.h.s.o", "kk.h.s.k.s.s.s.c"],
  },
  latticeBoss: {
    bpm: 138,
    swing: 0.04,
    gain: 0.26,
    bass: [
      [48, 48, R, 48, 48, R, 55, 48, 48, R, 43, 48, 55, R, 48, 43],
      [46, 46, R, 46, 46, R, 53, 46, 48, R, 43, 41, 43, R, 46, 48],
      [48, 48, 55, 48, 51, R, 48, 43, 41, 41, 48, 41, 43, R, 46, 48],
      [36, 36, 43, 36, 41, R, 43, 46, 48, 48, 55, 60, 55, 48, 43, 48],
    ],
    lead: [
      [79, R, 77, R, 76, R, 74, R, 79, 77, 76, 74, 72, R, 71, R],
      [79, 77, 76, 74, 72, 71, 69, R, 72, R, 76, R, 79, R, 84, R],
      [84, 79, 76, 72, 79, 76, 72, 67, 71, 72, 74, 76, 79, R, R, R],
      [84, 83, 84, 86, 84, 79, 76, 72, 74, 76, 79, 84, 72, R, 60, R],
    ],
    arp: [
      [60, 67, 72, 79, 60, 67, 76, 84, 60, 67, 72, 79, 55, 67, 72, 79],
      [58, 65, 70, 77, 58, 65, 74, 82, 60, 67, 72, 79, 55, 62, 67, 74],
      [60, 64, 67, 72, 64, 67, 72, 79, 63, 67, 70, 75, 60, 67, 76, 84],
      [53, 60, 65, 72, 55, 62, 67, 74, 60, 67, 72, 84, 55, 67, 79, 91],
    ],
    drums: ["k.h.s.h.k.h.s.h", "k.h.s.h.k.k.s.s", "k.h.s.h.k.h.s.o", "k.s.k.s.s.s.c.."],
  },
  wordplayBoss: {
    bpm: 150,
    swing: 0.06,
    gain: 0.26,
    bass: [
      [48, 48, 55, 48, 48, 60, 55, 48, 48, 48, 55, 48, 53, 55, 48, 43],
      [53, 53, 60, 53, 53, 65, 60, 53, 50, 50, 57, 50, 55, 50, 47, 50],
      [48, 52, 55, 60, 48, 55, 60, 64, 47, 50, 55, 59, 47, 55, 59, 62],
      [48, 48, 55, 60, 64, 60, 55, 48, 53, 50, 48, 43, 48, 55, 60, 67],
    ],
    lead: [
      [72, 76, 79, 84, 83, 84, 86, 84, 79, 76, 74, 76, 77, 74, 72, R],
      [77, 81, 84, 89, 88, 89, 91, 89, 84, 81, 79, 81, 84, 79, 76, R],
      [72, 71, 72, 76, 84, R, 83, 84, 86, 84, 79, 76, 72, R, 67, R],
      [84, 86, 88, 89, 84, 79, 76, 72, 79, 76, 72, 67, 72, R, 60, R],
    ],
    arp: [
      [60, 64, 67, 72, 60, 67, 76, 84, 60, 64, 72, 79, 58, 65, 74, 82],
      [65, 69, 72, 77, 65, 72, 81, 89, 62, 69, 74, 81, 62, 67, 74, 79],
      [60, 67, 72, 76, 60, 67, 79, 84, 59, 67, 71, 76, 59, 67, 74, 83],
      [60, 64, 67, 76, 72, 79, 84, 91, 58, 65, 70, 77, 55, 67, 72, 84],
    ],
    drums: ["k.h.s.h.k.h.s.o", "kk.h.s.h.k.k.s.h", "k.h.s.h.k.h.sho", "k.h.s.k.t.s.c.."],
  },
  tiltspinBoss: {
    bpm: 172,
    swing: 0.03,
    gain: 0.26,
    bass: [
      [46, 46, 46, 58, 53, 46, 46, 51, 46, 46, 58, 46, 51, 53, 46, 41],
      [44, 44, 44, 56, 51, 44, 44, 49, 49, 49, 61, 49, 56, 53, 49, 44],
      [41, 41, 53, 41, 48, 41, 41, 46, 46, 46, 58, 46, 51, 46, 44, 41],
      [46, 46, 58, 53, 46, 51, 58, 46, 44, 44, 56, 44, 46, 53, 58, 65],
    ],
    lead: [
      [70, 69, 70, 73, 77, R, 82, 81, 82, 77, 73, R, 75, 77, 82, 85],
      [68, 67, 68, 72, 75, R, 80, 79, 80, 75, 72, R, 73, 75, 77, 82],
      [77, 82, 85, 89, 85, 82, 77, 73, 75, 77, 80, 77, 73, 70, 65, R],
      [82, 85, 89, 85, 82, 77, 73, 70, 77, 82, 85, 89, 70, R, 58, R],
    ],
    arp: [
      [58, 65, 70, 77, 58, 65, 73, 82, 58, 65, 70, 77, 63, 70, 77, 85],
      [56, 63, 68, 75, 56, 63, 72, 80, 61, 68, 73, 80, 61, 68, 77, 85],
      [53, 60, 65, 73, 53, 60, 68, 77, 58, 65, 70, 82, 56, 63, 68, 80],
      [58, 65, 70, 77, 70, 77, 82, 89, 56, 68, 75, 82, 58, 70, 77, 89],
    ],
    drums: ["kk.h.s.h.k.h.sho", "k.h.s.h.kk.k.s.h", "k.h.s.o.k.h.s.h", "k.t.k.s.h.s.s.c"],
  },
  afterburnBoss: {
    bpm: 180,
    swing: 0.02,
    gain: 0.27,
    bass: [
      [38, 38, 38, 50, 45, 38, 38, 43, 38, 38, 50, 38, 45, 43, 38, 33],
      [36, 36, 36, 48, 43, 36, 36, 41, 41, 41, 53, 41, 48, 45, 41, 36],
      [33, 33, 45, 33, 40, 33, 33, 38, 38, 38, 50, 38, 43, 38, 36, 33],
      [38, 38, 50, 45, 38, 43, 50, 38, 36, 36, 48, 36, 38, 45, 50, 57],
    ],
    lead: [
      [74, 73, 74, 77, 81, R, 86, 85, 86, 81, 77, R, 74, 76, 77, 81],
      [72, 71, 72, 76, 79, R, 84, 83, 84, 79, 76, R, 77, 79, 81, 86],
      [69, 74, 77, 81, 86, 81, 77, 74, 72, 69, 67, 65, 62, 65, 69, R],
      [86, 81, 77, 74, 81, 77, 74, 69, 74, 77, 81, 86, 74, R, 62, R],
    ],
    arp: [
      [50, 57, 62, 69, 50, 62, 69, 74, 50, 57, 62, 74, 53, 62, 69, 81],
      [48, 55, 60, 67, 48, 60, 67, 72, 53, 60, 65, 77, 53, 65, 72, 84],
      [45, 52, 57, 64, 45, 57, 64, 69, 50, 57, 62, 74, 48, 55, 60, 72],
      [50, 57, 62, 74, 62, 69, 74, 86, 48, 60, 67, 79, 50, 62, 74, 86],
    ],
    drums: ["kk.h.s.h.k.h.s.h", "k.h.s.h.kk.k.sho", "k.h.s.h.k.h.s.o", "kk.h.s.t.s.s.c."],
  },
};

function themeForMode(mode: ModeId): ThemeId {
  if (mode === "powerline" || mode === "forcecore") return "horizon";
  if (mode === "megablast") return "skyfire";
  if (mode === "danmaku") return "curtain";
  if (mode === "invader") return "lattice";
  if (mode === "letters") return "wordplay";
  if (mode === "tilt") return "tiltspin";
  return "afterburn";
}

function bossTheme(theme: ThemeId): ThemeId {
  if (theme === "horizon") return "horizonBoss";
  if (theme === "skyfire") return "skyfireBoss";
  if (theme === "curtain") return "curtainBoss";
  if (theme === "lattice") return "latticeBoss";
  if (theme === "wordplay") return "wordplayBoss";
  if (theme === "tiltspin") return "tiltspinBoss";
  if (theme === "afterburn") return "afterburnBoss";
  return theme;
}

function songGain() {
  const s = SONGS[current];
  const g = s.gain * (current === "hangar" ? 1 : 1.08);
  return enabled ? g : 0.0001;
}

function stopPad() {
  for (const o of padOsc) {
    try {
      o.stop();
    } catch {
      /* already */
    }
  }
  padOsc = [];
  padGain = null;
}

function startPad(song: Song) {
  const c = ctx;
  if (!c || !musicGain || !song.pad?.length) {
    stopPad();
    return;
  }
  stopPad();
  padGain = c.createGain();
  padGain.gain.value = 0.03;
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = 720;
  padGain.connect(f);
  f.connect(musicGain);
  for (const n of song.pad) {
    const o = c.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = hz(n);
    o.connect(padGain);
    o.start();
    padOsc.push(o);
  }
}

function stopScheduler(mute = false) {
  if (timer != null) {
    window.clearTimeout(timer);
    timer = null;
  }
  stopPad();
  if (mute && musicGain) {
    musicGain.gain.setTargetAtTime(0.0001, ctx?.currentTime ?? 0, 0.05);
  }
}

function scheduleStep(s: number, t: number) {
  const song = SONGS[current];
  const stepDur = 60 / song.bpm / 4;
  const bar = Math.floor(s / 16) % song.bass.length;
  const i = s % 16;
  const swung = t + (i % 2 === 1 ? stepDur * song.swing : 0);
  const d = ((song.drums[bar] ?? song.drums[0] ?? "") + "................").slice(0, 16);
  drum(d[i] ?? ".", swung);
  bassNote(song.bass[bar]?.[i] ?? 0, swung, stepDur);
  leadNote(song.lead[bar]?.[i] ?? 0, swung, stepDur, current.endsWith("Boss") && i % 8 === 0);
  arpNote(song.arp[bar]?.[i] ?? 0, swung, stepDur, i % 2 === 0 ? -0.35 : 0.35);
}

function tickScheduler() {
  const c = ctx;
  if (!c || !enabled) return;
  const stepDur = 60 / SONGS[current].bpm / 4;
  while (nextTime < c.currentTime + 0.14) {
    scheduleStep(step, nextTime);
    nextTime += stepDur;
    step += 1;
  }
  timer = window.setTimeout(tickScheduler, 24);
}

function startTheme(theme: ThemeId) {
  const c = ac();
  if (!c || !musicGain || !enabled) return;
  if (current === theme && timer != null) return;
  current = theme;
  step = 0;
  nextTime = c.currentTime + 0.05;
  musicGain.gain.cancelScheduledValues(c.currentTime);
  musicGain.gain.setTargetAtTime(songGain(), c.currentTime, 0.06);
  startPad(SONGS[theme]);
  if (timer == null) tickScheduler();
}

export function syncMusic(w: {
  running: boolean;
  paused: boolean;
  over: boolean;
  mode: ModeId;
  bossArmed: boolean;
}) {
  if (!unlocked || !enabled) {
    if (!enabled) stopScheduler(true);
    return;
  }
  const c = ac();
  if (!c || !musicGain) return;
  if (w.paused) {
    musicGain.gain.setTargetAtTime(0.04, c.currentTime, 0.08);
    return;
  }
  const stage = themeForMode(w.mode);
  const theme = !w.running || w.over ? "hangar" : w.bossArmed ? bossTheme(stage) : stage;
  const sig = `${theme}:${enabled ? 1 : 0}`;
  if (sig !== lastSig) {
    lastSig = sig;
    startTheme(theme);
  } else {
    musicGain.gain.setTargetAtTime(songGain(), c.currentTime, 0.12);
  }
}
