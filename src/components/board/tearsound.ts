/*
 * the stub tearing (round 8x): paper. a soft rip, made of filtered noise,
 * as loud as the tear is quick, and a small dry tick each time it goes
 * through one of the dotted line's holes. no files: a second of noise is
 * made once, the first time the stub is pressed (inside the press, so
 * phones allow it), and kept; on the board's one audio context (audio.ts,
 * shared with the scratch), asleep at rest. it stops
 * at once (a few ms, no click) when the tear stops, is let go or
 * cancelled. it sits well under a song, like the record's scratch.
 */

import {
  audioContext,
  holdAudio,
  releaseAudio,
} from "@/components/board/audio";

/** the rip at its loudest, and a tick's */
const RIP = 0.07;
const TICK = 0.09;
/** how quickly the rip follows the tear, and how quickly it stops (s) */
const FOLLOW = 0.02;
const HUSH = 0.004;
/** let go: the context sleeps this long after (ms) */
const NAP = 220;
/** the tear stopped moving (the hand held still): the rip goes quiet */
const STILL = 60;

export type TearSound = {
  /** inside a press: make (or wake) the sound */
  prime: () => void;
  /** the rip, 0–1, as quick as the tear is going */
  rip: (level: number) => void;
  /** one hole torn through */
  tick: () => void;
  /** quiet at once */
  stop: () => void;
};

type Graph = {
  ctx: AudioContext;
  noise: AudioBuffer;
  rip: GainNode;
  out: GainNode;
};

const debug =
  process.env.NODE_ENV !== "production"
    ? { contexts: 0, ticks: 0, primes: 0, stops: 0, level: 0 }
    : null;
if (debug && typeof window !== "undefined")
  (window as unknown as { __tearDebug: typeof debug }).__tearDebug = debug;

let g: Graph | null = null;
let nap = 0;
let still = 0;

function build(): Graph | null {
  // (the board's one context, shared with the record's scratch: audio.ts)
  const ctx = audioContext();
  if (!ctx) return null;
  const sr = ctx.sampleRate;
  const noise = ctx.createBuffer(1, sr, sr);
  const d = noise.getChannelData(0);
  // paper: white noise, roughened by short random swells (the fibres)
  let swell = 0;
  for (let i = 0; i < d.length; i++) {
    if (Math.random() < 0.004) swell = 0.4 + Math.random() * 0.6;
    swell *= 0.9993;
    d[i] = (Math.random() * 2 - 1) * (0.35 + swell);
  }
  const out = ctx.createGain();
  out.gain.value = 1;
  out.connect(ctx.destination);
  // the rip: the noise, looped, through a band where paper sounds papery
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 2400;
  band.Q.value = 0.7;
  const rip = ctx.createGain();
  rip.gain.value = 0;
  src.connect(band);
  band.connect(rip);
  rip.connect(out);
  src.start();
  if (debug) debug.contexts += 1;
  return { ctx, noise, rip, out };
}

const sleep = () => {
  window.clearTimeout(nap);
  nap = window.setTimeout(() => releaseAudio("tear"), NAP);
};

export const tearSound: TearSound = {
  prime() {
    if (typeof window === "undefined") return;
    window.clearTimeout(nap);
    g ??= build();
    if (!g) return;
    if (debug) debug.primes += 1;
    holdAudio("tear");
  },
  rip(level) {
    if (!g) return;
    const v = Math.max(0, Math.min(1, level)) * RIP;
    if (debug) debug.level = v;
    g.rip.gain.setTargetAtTime(v, g.ctx.currentTime, v ? FOLLOW : HUSH);
    window.clearTimeout(still);
    if (v) still = window.setTimeout(() => tearSound.rip(0), STILL);
  },
  tick() {
    if (!g) return;
    const { ctx, noise, out } = g;
    const t = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const hi = ctx.createBiquadFilter();
    hi.type = "highpass";
    hi.frequency.value = 2800 + Math.random() * 1600;
    const env = ctx.createGain();
    env.gain.setValueAtTime(TICK * (0.6 + Math.random() * 0.4), t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);
    s.connect(hi);
    hi.connect(env);
    env.connect(out);
    s.start(t, Math.random() * 0.9, 0.022);
    if (debug) debug.ticks += 1;
  },
  stop() {
    if (!g) return;
    window.clearTimeout(still);
    if (debug) {
      debug.stops += 1;
      debug.level = 0;
    }
    g.rip.gain.cancelScheduledValues(g.ctx.currentTime);
    g.rip.gain.setTargetAtTime(0, g.ctx.currentTime, HUSH);
    sleep();
  },
};
