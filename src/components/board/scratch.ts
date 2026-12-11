/*
 * the record scratches. while a photo is carried with its middle over the
 * record, moving it back and forth makes a quiet dj scratch: a short loop
 * of "what's on the record" (a buzzy note, some rumbly noise and a little
 * crackle, made here once, no files) played faster the faster it moves,
 * through a band-pass that opens up with the speed. one way plays the loop
 * forwards and brighter, the other way a reversed copy, lower and more
 * nasal, so the two strokes sound different. held still, it goes quiet.
 *
 * everything is made once, the first time a photo is picked up (inside the
 * press, so phones allow it), and kept: one shared audio context, two
 * looping sources that never stop, and a few nodes after them. nothing is
 * made per move. the context only runs while a photo is held; a moment
 * after it's let go it's suspended, so it costs nothing at rest. it stops
 * at once (a few ms fade, no click) when the photo leaves the record, is
 * let go or dropped, the pointer is taken away, the tab is hidden, or the
 * board closes. it sits well under a song: at its loudest about -18 dBFS.
 */

/** the loudest it gets (about -18 dBFS) */
const PEAK = 0.126;
/** the band-pass takes a lot off the loop: this much back, measured so the
 * loudest stroke still peaks at about PEAK */
const MAKEUP = 3.2;
/** the loop: half a second (whole cycles of everything in it) */
const LOOP = 0.5;
/** record heights a second that count as a brisk stroke */
const BRISK = 4;
/** below this (of a brisk stroke) it's held still: silent */
const STILL = 0.04;
/** how quickly it follows the hand, and how quickly it stops (seconds) */
const FOLLOW = 0.018;
const HUSH = 0.004;
/** let go: the context is put to sleep this long after (ms) */
const NAP = 160;

type Graph = {
  ctx: AudioContext;
  fwd: AudioBufferSourceNode;
  rev: AudioBufferSourceNode;
  gFwd: GainNode;
  gRev: GainNode;
  band: BiquadFilterNode;
  out: GainNode;
};

let g: Graph | null = null;
// a photo is held (since its press): the sound may play
let held = false;
// and it's sounding (over the record, moving)
let on = false;
let lastX = 0;
let lastY = 0;
let lastT = -1;
// how fast, signed, in brisk strokes (smoothed)
let v = 0;
let nap = 0;

const debug =
  process.env.NODE_ENV !== "production"
    ? {
        ctx: null as AudioContext | null,
        out: null as GainNode | null,
        contexts: 0,
        nodes: 0,
        primes: 0,
        starts: 0,
        stops: 0,
        naps: 0,
        held: false,
        on: false,
        rate: 0,
        freq: 0,
        level: 0,
        dir: 0,
      }
    : null;
if (debug && typeof window !== "undefined")
  (window as unknown as { __scratchDebug: typeof debug }).__scratchDebug =
    debug;

/** what's on the record: a buzzy note that swells twice, rumbly noise and a
 * few crackles, peaking at ±1, and the same backwards */
function loops(ctx: AudioContext): [AudioBuffer, AudioBuffer] {
  const sr = ctx.sampleRate;
  const n = Math.round(sr * LOOP);
  const fwd = ctx.createBuffer(1, n, sr);
  const rev = ctx.createBuffer(1, n, sr);
  const d = fwd.getChannelData(0);
  const f0 = 150; // Hz: 75 whole cycles in the loop
  let brown = 0;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let tone = 0;
    for (let k = 1; k <= 8; k++) tone += Math.sin(2 * Math.PI * f0 * k * t) / k;
    const swell = 0.6 + 0.4 * Math.sin(2 * Math.PI * 4 * t);
    brown = brown * 0.985 + (Math.random() * 2 - 1) * 0.15;
    d[i] = 0.55 * tone * swell * 0.5 + 0.45 * brown;
  }
  // a few crackles: short ticks that die away at once
  for (let c = 0; c < 7; c++) {
    const at = Math.floor(Math.random() * (n - 64));
    const amp = (0.5 + Math.random() * 0.5) * (Math.random() < 0.5 ? -1 : 1);
    for (let j = 0; j < 48; j++) d[at + j] += amp * Math.exp(-j / 6);
  }
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]));
  const r = rev.getChannelData(0);
  for (let i = 0; i < n; i++) {
    d[i] /= peak || 1;
    r[n - 1 - i] = d[i];
  }
  return [fwd, rev];
}

function build(): Graph | null {
  const C =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!C) return null;
  let ctx: AudioContext;
  try {
    ctx = new C();
  } catch {
    return null;
  }
  const [a, b] = loops(ctx);
  const source = (buf: AudioBuffer) => {
    const s = ctx.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    return s;
  };
  const fwd = source(a);
  const rev = source(b);
  const gFwd = ctx.createGain();
  const gRev = ctx.createGain();
  gRev.gain.value = 0;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 600;
  band.Q.value = 1.2;
  const out = ctx.createGain();
  out.gain.value = 0;
  fwd.connect(gFwd);
  rev.connect(gRev);
  gFwd.connect(band);
  gRev.connect(band);
  band.connect(out);
  out.connect(ctx.destination);
  fwd.start();
  rev.start();
  // a hidden tab: quiet now, and asleep
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  if (debug) {
    debug.ctx = ctx;
    debug.out = out;
    debug.contexts += 1;
    debug.nodes += 6;
  }
  return { ctx, fwd, rev, gFwd, gRev, band, out };
}

/** the context made (once) and woken, from inside a press or a let-go, so
 * phones allow it; nothing is armed */
function wake() {
  if (typeof window === "undefined") return;
  g ??= build();
  if (g && g.ctx.state !== "running") g.ctx.resume().catch(() => {});
}

/** a photo picked up: it may scratch until it's let go */
function prime() {
  wake();
  if (!g) return;
  window.clearTimeout(nap);
  nap = 0;
  held = true;
  on = false;
  lastT = -1;
  v = 0;
  if (debug) {
    debug.primes += 1;
    debug.held = true;
  }
}

/** quiet, in a few ms */
function hush() {
  if (!g) return;
  g.out.gain.setTargetAtTime(0, g.ctx.currentTime, HUSH);
  if (on && debug) debug.stops += 1;
  on = false;
  if (debug) {
    debug.on = false;
    debug.level = 0;
  }
}

/** let go (or taken away, hidden, closed): quiet now, asleep in a moment */
function stop() {
  hush();
  held = false;
  if (debug) debug.held = false;
  if (!g || nap) return;
  const ctx = g.ctx;
  nap = window.setTimeout(() => {
    nap = 0;
    if (held || ctx.state !== "running") return;
    ctx.suspend().catch(() => {});
    if (debug) debug.naps += 1;
  }, NAP);
}

/**
 * once a frame while a photo is carried: whether its middle is over the
 * record, where it is (px), how big the record's frame is (px) and the
 * frame's time (ms). no objects are made here
 */
function update(inside: boolean, x: number, y: number, z: number, t: number) {
  if (!held || !g) return;
  const dx = x - lastX;
  const dy = y - lastY;
  const dt =
    lastT < 0 ? 0 : Math.min(0.1, Math.max(1 / 240, (t - lastT) / 1000));
  lastX = x;
  lastY = y;
  lastT = t;
  if (dt > 0) {
    // the way it's going along its main line: right or up is forwards
    const along = Math.abs(dx) >= Math.abs(dy) ? dx : -dy;
    const raw = (Math.sign(along) * Math.hypot(dx, dy)) / dt / Math.max(1, z);
    v += (raw / BRISK - v) * 0.45;
  }
  if (!inside || g.ctx.state !== "running") {
    if (on) hush();
    return;
  }
  if (!on) {
    on = true;
    if (debug) {
      debug.starts += 1;
      debug.on = true;
    }
  }
  const now = g.ctx.currentTime;
  const u = Math.min(1.25, Math.abs(v));
  const back = v < 0;
  const rate = back ? 0.3 + 1.1 * u : 0.35 + 1.4 * u;
  const freq = back ? 380 * 2 ** (2.2 * u) : 520 * 2 ** (2.5 * u);
  const level =
    u < STILL ? 0 : PEAK * MAKEUP * Math.min(1, (u - STILL) / 0.66) ** 0.8;
  g.fwd.playbackRate.setTargetAtTime(rate, now, FOLLOW);
  g.rev.playbackRate.setTargetAtTime(rate, now, FOLLOW);
  g.band.frequency.setTargetAtTime(freq, now, FOLLOW);
  g.band.Q.setTargetAtTime(back ? 1.8 : 1.1, now, FOLLOW);
  g.gFwd.gain.setTargetAtTime(back ? 0 : 1, now, 0.008);
  g.gRev.gain.setTargetAtTime(back ? 1 : 0, now, 0.008);
  g.out.gain.setTargetAtTime(level, now, FOLLOW);
  if (debug) {
    debug.rate = rate;
    debug.freq = freq;
    debug.level = level;
    debug.dir = back ? -1 : 1;
  }
}

export const scratch = { wake, prime, update, stop };
