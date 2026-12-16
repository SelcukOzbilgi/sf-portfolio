import {
  arrange,
  DECK_ASPECT,
  type End,
  isNarrow,
  type Layout,
  type Places,
  placeOf,
  scaleFor,
  sizeOf,
  type Tie,
  tiesFor,
  underWidth,
  ZONE_LIFT,
  zoneSize,
} from "@/components/board/arrange";
import { scratch } from "@/components/board/scratch";
import type { Pinned } from "@/content/board";

/*
 * everything on the board that moves, outside react: one loop, run only
 * while something is still moving, that springs the photos to where they
 * belong and swings the strings between them, and writes the result
 * straight onto the page (transforms, and the strings' paths).
 *
 * a photo goes exactly where it's put: picked up it grows a little and
 * leans into the way it's going; let go, it stays right there (anywhere on
 * the sheet, over the header or another photo, as long as some of it is
 * still on the sheet) and only its lean and size settle. the record is the
 * one place that does anything: a photo let go with its middle over the
 * disc springs onto it and plays, and when it comes off again (ejected, or
 * another one put on) it goes back to where it was before. each string is
 * a short chain of points with a little slack, pulled down and tied at both
 * ends to the edges of what it joins, so it sags, trails and swings as they
 * move. with reduced motion nothing leans, springs or swings: things are
 * simply where they're put.
 */

const STEP = 1 / 120; // seconds, per step of the springs and strings
const POINTS = 9; // per string
const GRAVITY = 1500; // px/s², on the strings
const SLACK = 1.045; // a string is this much longer than the gap it spans
const LIFT = 1.045; // a photo, picked up
const LEAN = 0.011; // degrees of lean per px/s
const MAX_LEAN = 10;
const PIN_IN = 5; // a string's pin sits this far inside the card's edge
/** how much of a photo has to stay on the sheet (of its area) */
const SHOWN = 0.4;
/** the record on the turntable's platter, in turntable heights (z) from the
 * turntable's middle: a little left of it, and its radius (board.css
 * .board-record, measured off public/board/deck-base.webp) */
const DISC_X = -0.1217;
const DISC_Y = -0.0171;
const DISC = 0.4749;
/** a photo on the record reaches this far out on it (corner to corner), so
 * a ring of the record shows round it and the tonearm stays clear */
const ON_DISC = 0.64;

type Body = {
  el: HTMLElement;
  id: string;
  cw: number;
  ch: number;
  base: number; // its tilt at rest
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  sc: number;
  vs: number;
  tx: number;
  ty: number;
  trot: number;
  tsc: number;
  mode: "rest" | "drag";
  wait: number; // ms, on the way in, before it heads for its place
  // where the board put it (0–1 of the room it has), until it's moved
  fx: number;
  fy: number;
  /** where it was put by hand: its middle, 0–1 across and down the sheet */
  own: { x: number; y: number } | null;
  shown: string;
};

type Rope = {
  tie: Tie;
  p: Float64Array;
  q: Float64Array;
  path: SVGPathElement;
  /** its two pins, each in the layer of the photo (or record) it's on */
  a: SVGCircleElement;
  b: SVGCircleElement;
  shown: string;
  /** hidden for now (it would run beside another one) */
  off: boolean;
};

export type MotionOpts = {
  area: HTMLElement;
  zone: HTMLElement;
  cards: HTMLElement[];
  strings: SVGSVGElement;
  /** the record's own pins (on the deck: under every photo) */
  pins: SVGSVGElement;
  /** each card's pins, one layer per card, stacked just above it */
  cardPins: SVGSVGElement[];
  board: readonly Pinned[];
  layout: Layout | null;
  /** where photos were put by hand before (they go back there) */
  places: Places;
  /** where the board came out of (the folder), in window pixels */
  from: { x: number; y: number } | null;
  reduced: boolean;
  /** laid out afresh (the first time, or reset) */
  onArrange: (layout: Layout) => void;
  /** a card was put somewhere new: its middle, 0–1 of the sheet */
  onMove: (id: string, x: number, y: number) => void;
  /** a card was dropped on the record (or dragged off it: null) */
  onDrop: (id: string | null) => void;
};

export type Motion = ReturnType<typeof createMotion>;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** a spring towards `to`, a step at a time; returns the new [x, v] */
function spring(
  x: number,
  v: number,
  to: number,
  k: number,
  damp: number,
): [number, number] {
  const nv = v + (k * (to - x) - damp * v) * STEP;
  return [x + nv * STEP, nv];
}

/** the board's scale for a room this size (it tries a few layouts to find
 * it, so each size is worked out once and kept) */
const scales = new Map<string, number>();
function scaleOf(w: number, h: number, pins: readonly Pinned[]) {
  const key = `${w}x${h}`;
  let k = scales.get(key);
  if (k === undefined) {
    k = scaleFor(w, h, pins);
    if (scales.size > 64) scales.clear();
    scales.set(key, k);
  }
  return k;
}

/** how much of a span of half-width `half` about `c` lies within 0..size */
const within = (c: number, half: number, size: number) =>
  clamp((Math.min(c + half, size) - Math.max(c - half, 0)) / (2 * half), 0, 1);

export function createMotion(o: MotionOpts) {
  // the sheet the board is on (the area sits inside it, below the header)
  const sheet = o.area.parentElement ?? o.area;
  let w = 0;
  let h = 0;
  let sw = 0;
  let sh = 0;
  let ax = 0;
  let ay = 0;
  let k = 1;
  let z = 0; // the record's frame, px
  let zx = 0;
  let zy = 0;
  let raf = 0;
  // a resize waiting for the next frame (one per frame, however many come)
  let sized = 0;
  let last = 0;
  let acc = 0;
  let placed = -1;
  let gone = false;
  let order: number[] = o.cards.map((_, i) => i);
  let ropes: Rope[] = [];
  let layout: Layout = o.layout ?? {};

  const drag = {
    i: -1,
    pointer: -1,
    offX: 0,
    offY: 0,
    left: 0,
    top: 0,
    moved: false,
    wasPlaced: false,
    touch: false,
    samples: [] as { t: number; x: number; y: number }[],
  };

  const bodies: Body[] = o.board.map((pin, i) => ({
    el: o.cards[i],
    id: pin.id,
    cw: 0,
    ch: 0,
    base: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    rot: 0,
    vr: 0,
    sc: 1,
    vs: 0,
    tx: 0,
    ty: 0,
    trot: 0,
    tsc: 1,
    mode: "rest",
    wait: 0,
    fx: 0.5,
    fy: 0.5,
    own: null,
    shown: "",
  }));

  /** the room, the scale, and the sizes of everything in it */
  const measure = () => {
    w = o.area.clientWidth;
    h = o.area.clientHeight;
    // (layout sizes, not the box on screen: the sheet may still be
    // scaling in)
    sw = sheet.clientWidth;
    sh = sheet.clientHeight;
    ax = sheet === o.area ? 0 : o.area.offsetLeft;
    ay = sheet === o.area ? 0 : o.area.offsetTop;
    k = scaleOf(w, h, o.board);
    z = zoneSize(k);
    zx = w / 2;
    zy = h / 2 - ZONE_LIFT;
    o.area.style.setProperty("--s", k.toFixed(4));
    o.area.style.setProperty("--z", `${z}px`);
    o.area.style.setProperty("--uw", `${underWidth(w)}px`);
    o.strings.setAttribute("viewBox", `0 0 ${w} ${h}`);
    for (const el of [o.pins, ...o.cardPins])
      el.setAttribute("viewBox", `0 0 ${w} ${h}`);
    bodies.forEach((b, i) => {
      const [a, c] = sizeOf(o.board[i], i);
      b.cw = a * k;
      b.ch = c * k;
    });
  };

  /**
   * a card's middle, kept so that enough of it is on the sheet: as is if
   * it already is, otherwise moved straight towards where all of it would
   * be, just far enough (so it never jumps as it's carried along an edge)
   */
  const keepIn = (b: Body, x: number, y: number): [number, number] => {
    const hw = b.cw / 2;
    const hh = b.ch / 2;
    const sx = ax + x;
    const sy = ay + y;
    const seen = (px: number, py: number) =>
      within(px, hw, sw) * within(py, hh, sh);
    if (seen(sx, sy) >= SHOWN) return [x, y];
    const qx = sw > b.cw ? clamp(sx, hw, sw - hw) : sw / 2;
    const qy = sh > b.ch ? clamp(sy, hh, sh - hh) : sh / 2;
    let lo = 0;
    let hi = 1;
    for (let n = 0; n < 24; n++) {
      const t = (lo + hi) / 2;
      if (seen(sx + (qx - sx) * t, sy + (qy - sy) * t) >= SHOWN) hi = t;
      else lo = t;
    }
    return [sx + (qx - sx) * hi - ax, sy + (qy - sy) * hi - ay];
  };

  /** a point on the board, as 0–1 of the sheet (and back) */
  const toSheet = (x: number, y: number) => ({
    x: (ax + x) / Math.max(1, sw),
    y: (ay + y) / Math.max(1, sh),
  });

  /** where the board itself would put a card */
  const laid = (b: Body) =>
    placeOf({ fx: b.fx, fy: b.fy, r: 0 }, w, h, b.cw, b.ch);

  /** where a card belongs off the record: where it was put, or laid */
  const home = (b: Body): [number, number] =>
    b.own ? keepIn(b, b.own.x * sw - ax, b.own.y * sh - ay) : laid(b);

  /** how small a photo gets to sit on the record */
  const fit = (b: Body) =>
    (2 * ON_DISC * DISC * z) / Math.max(1, Math.hypot(b.cw, b.ch));
  /** over the record on the turntable (the wood round it doesn't count) */
  const onDisc = (x: number, y: number) =>
    Math.hypot(x - (zx + z * DISC_X), y - (zy + z * DISC_Y)) <= z * DISC;

  /** where each card is headed, now (its place, or the record) */
  const aim = (b: Body, i: number) => {
    if (i === placed) {
      b.tx = zx + z * DISC_X;
      b.ty = zy + z * DISC_Y;
      b.tsc = fit(b);
      b.trot = -2;
    } else {
      [b.tx, b.ty] = home(b);
      b.tsc = 1;
      b.trot = b.base;
    }
  };

  /** the photos in order, each with its pins just above it (and under the
   * next photo up): 10, 12… for the photos, 11, 13… for their pins, all
   * under the tonearm (40). One in hand is lifted with its pins (1000) */
  const restack = () => {
    order.forEach((i, n) => {
      o.cards[i].style.zIndex = String(10 + n * 2);
      o.cardPins[i].style.zIndex = String(11 + n * 2);
    });
  };

  const raise = (i: number) => {
    order = [...order.filter((n) => n !== i), i];
    restack();
  };

  /** where a string meets a card: on its edge, towards (x, y) */
  const edge = (b: Body, x: number, y: number): [number, number] => {
    const r = (b.rot * Math.PI) / 180;
    const c = Math.cos(r);
    const s = Math.sin(r);
    const dx = x - b.x;
    const dy = y - b.y;
    const lx = dx * c + dy * s;
    const ly = -dx * s + dy * c;
    const hw = Math.max(1, b.cw / 2 - PIN_IN);
    const hh = Math.max(1, b.ch / 2 - PIN_IN);
    const t = 1 / Math.max(Math.abs(lx) / hw, Math.abs(ly) / hh, 1e-6);
    const px = lx * t * b.sc;
    const py = ly * t * b.sc;
    return [b.x + px * c - py * s, b.y + px * s + py * c];
  };

  const centre = (e: End): [number, number] =>
    e === "zone" ? [zx, zy] : [bodies[e].x, bodies[e].y];

  /** the two ends of a string, right now */
  const ends = (tie: Tie): [number, number, number, number] => {
    const [a, b] = tie;
    const ca = centre(a);
    const cb = centre(b);
    const at = (e: End, toward: [number, number]): [number, number] => {
      if (e !== "zone") return edge(bodies[e], toward[0], toward[1]);
      // (on the edge of the turntable's wood, which is wider than tall)
      const dx = toward[0] - zx;
      const dy = toward[1] - zy;
      const hw = (z * DECK_ASPECT) / 2 - PIN_IN;
      const hh = z / 2 - PIN_IN;
      const t = 1 / Math.max(Math.abs(dx) / hw, Math.abs(dy) / hh, 1e-6);
      return [zx + dx * t, zy + dy * t];
    };
    const pa = at(a, cb);
    const pb = at(b, ca);
    return [pa[0], pa[1], pb[0], pb[1]];
  };

  /** a string laid out hanging, at rest */
  const seed = (r: Rope) => {
    const [ax0, ay0, bx, by] = ends(r.tie);
    const sag = Math.min(40, Math.hypot(bx - ax0, by - ay0) * 0.12);
    for (let j = 0; j < POINTS; j++) {
      const t = j / (POINTS - 1);
      const x = ax0 + (bx - ax0) * t;
      const y = ay0 + (by - ay0) * t + Math.sin(Math.PI * t) * sag;
      r.p[j * 2] = x;
      r.p[j * 2 + 1] = y;
      r.q[j * 2] = x;
      r.q[j * 2 + 1] = y;
    }
  };

  /** the strings, one step on; how far the most-moved point went */
  const swing = () => {
    let most = 0;
    for (const r of ropes) {
      const [ax0, ay0, bx, by] = ends(r.tie);
      const { p, q } = r;
      const n = POINTS - 1;
      p[0] = ax0;
      p[1] = ay0;
      p[n * 2] = bx;
      p[n * 2 + 1] = by;
      q[0] = ax0;
      q[1] = ay0;
      q[n * 2] = bx;
      q[n * 2 + 1] = by;
      for (let j = 1; j < n; j++) {
        const x = p[j * 2];
        const y = p[j * 2 + 1];
        const vx = (x - q[j * 2]) * 0.986;
        const vy = (y - q[j * 2 + 1]) * 0.986;
        q[j * 2] = x;
        q[j * 2 + 1] = y;
        p[j * 2] = x + vx;
        p[j * 2 + 1] = y + vy + GRAVITY * STEP * STEP;
        most = Math.max(most, Math.abs(vx), Math.abs(vy));
      }
      // only pulled, never pushed: a string, not a stick
      const seg = (Math.hypot(bx - ax0, by - ay0) * SLACK + 4) / n;
      for (let round = 0; round < 12; round++) {
        for (let j = 0; j < n; j++) {
          const dx = p[j * 2 + 2] - p[j * 2];
          const dy = p[j * 2 + 3] - p[j * 2 + 1];
          const d = Math.hypot(dx, dy);
          if (d <= seg) continue;
          const f = (d - seg) / d;
          const first = j === 0;
          const lastOne = j === n - 1;
          const ka = first ? 0 : lastOne ? 1 : 0.5;
          const kb = lastOne ? 0 : first ? 1 : 0.5;
          p[j * 2] += dx * f * ka;
          p[j * 2 + 1] += dy * f * ka;
          p[j * 2 + 2] -= dx * f * kb;
          p[j * 2 + 3] -= dy * f * kb;
        }
      }
    }
    return most;
  };

  /** a still string for reduced motion: a plain curve, hanging a little */
  const hang = (r: Rope) => {
    const [ax0, ay0, bx, by] = ends(r.tie);
    const sag = Math.min(36, Math.hypot(bx - ax0, by - ay0) * 0.1);
    for (let j = 0; j < POINTS; j++) {
      const t = j / (POINTS - 1);
      r.p[j * 2] = ax0 + (bx - ax0) * t;
      r.p[j * 2 + 1] = ay0 + (by - ay0) * t + 4 * t * (1 - t) * sag;
    }
  };

  const bodyStep = (b: Body, i: number) => {
    if (b.wait > 0) {
      b.wait -= STEP * 1000;
      if (b.wait <= 0) aim(b, i);
    }
    if (o.reduced) {
      if (b.mode !== "drag") {
        b.x = b.tx;
        b.y = b.ty;
      }
      b.rot = b.trot;
      b.sc = b.tsc;
      b.vx = b.vy = b.vr = b.vs = 0;
      return;
    }
    if (b.mode === "drag") {
      // the lean follows how fast it's going sideways, and dies away when
      // the pointer rests
      const recent = drag.samples.at(-1);
      if (recent && performance.now() - recent.t > 60) b.vx *= 0.82;
      b.trot = b.base + clamp(b.vx * LEAN, -MAX_LEAN, MAX_LEAN);
    } else {
      [b.x, b.vx] = spring(b.x, b.vx, b.tx, 260, 26);
      [b.y, b.vy] = spring(b.y, b.vy, b.ty, 260, 26);
    }
    [b.rot, b.vr] = spring(b.rot, b.vr, b.trot, 260, 19);
    [b.sc, b.vs] = spring(b.sc, b.vs, b.tsc, 420, 24);
  };

  const still = (b: Body) =>
    b.mode === "rest" &&
    b.wait <= 0 &&
    Math.abs(b.x - b.tx) < 0.05 &&
    Math.abs(b.y - b.ty) < 0.05 &&
    Math.abs(b.vx) + Math.abs(b.vy) < 0.5 &&
    Math.abs(b.rot - b.trot) < 0.02 &&
    Math.abs(b.vr) < 0.05 &&
    Math.abs(b.sc - b.tsc) < 0.0005 &&
    Math.abs(b.vs) < 0.002;

  const render = () => {
    for (const b of bodies) {
      const t = `translate3d(${(b.x - b.cw / 2).toFixed(2)}px,${(b.y - b.ch / 2).toFixed(2)}px,0) rotate(${b.rot.toFixed(2)}deg) scale(${b.sc.toFixed(4)})`;
      if (t !== b.shown) {
        b.el.style.transform = t;
        b.shown = t;
      }
    }
    for (const r of ropes) {
      const { p } = r;
      const f = (v: number) => v.toFixed(1);
      let d = `M${f(p[0])} ${f(p[1])}`;
      for (let j = 1; j < POINTS - 1; j++) {
        const mx = (p[j * 2] + p[j * 2 + 2]) / 2;
        const my = (p[j * 2 + 1] + p[j * 2 + 3]) / 2;
        d += `Q${f(p[j * 2])} ${f(p[j * 2 + 1])} ${f(mx)} ${f(my)}`;
      }
      const n = (POINTS - 1) * 2;
      d += `L${f(p[n])} ${f(p[n + 1])}`;
      if (d !== r.shown) {
        r.path.setAttribute("d", d);
        r.shown = d;
        r.a.setAttribute("cx", f(p[0]));
        r.a.setAttribute("cy", f(p[1]));
        r.b.setAttribute("cx", f(p[n]));
        r.b.setAttribute("cy", f(p[n + 1]));
      }
    }
  };

  const frame = (now: number) => {
    raf = 0;
    if (gone) return;
    acc += Math.min(0.05, (now - last) / 1000);
    last = now;
    let most = 0;
    let steps = 0;
    while (acc >= STEP && steps < 8) {
      bodies.forEach(bodyStep);
      if (o.reduced) ropes.forEach(hang);
      else most = Math.max(most, swing());
      acc -= STEP;
      steps += 1;
    }
    if (steps === 8) acc = 0;
    render();
    // a photo carried over the record scratches it (board/scratch.ts)
    if (drag.i >= 0 && drag.moved) {
      const b = bodies[drag.i];
      scratch.update(onDisc(b.x, b.y), b.x, b.y, z, now);
    }
    const busy =
      drag.i >= 0 || !bodies.every(still) || (!o.reduced && most > 0.01);
    if (busy) raf = requestAnimationFrame(frame);
    else {
      // exactly where they're meant to be, at the end
      for (const b of bodies) {
        b.x = b.tx;
        b.y = b.ty;
        b.rot = b.trot;
        b.sc = b.tsc;
      }
      render();
    }
  };

  /** something's moving: run the loop (if it isn't already) */
  const kick = () => {
    if (raf || gone) return;
    last = performance.now();
    acc = STEP;
    raf = requestAnimationFrame(frame);
  };

  /** everything where it belongs, at once (after a resize, say) */
  const snap = () => {
    bodies.forEach((b, i) => {
      if (b.mode === "drag") return;
      b.mode = "rest";
      b.wait = 0;
      aim(b, i);
      b.x = b.tx;
      b.y = b.ty;
      b.rot = b.trot;
      b.sc = b.tsc;
      b.vx = b.vy = b.vr = b.vs = 0;
    });
    ropes.forEach(o.reduced ? hang : seed);
    render();
  };

  /** the board's own spots (and tilts) for every card */
  const lay = () => {
    bodies.forEach((b) => {
      const spot = layout[b.id] ?? { fx: 0.5, fy: 0.5, r: 0 };
      b.fx = spot.fx;
      b.fy = spot.fy;
      b.base = spot.r;
    });
  };

  /** the strings, by where the board itself puts the cards (so the same
   * photos are always tied together, wherever they've been put since) */
  const tie = () => {
    const ties = tiesFor(
      bodies.map((b) => laid(b)),
      w,
      h,
      isNarrow(w, h, k),
    );
    const paths = [...o.strings.querySelectorAll("path")];
    for (const r of ropes) {
      r.a.remove();
      r.b.remove();
    }
    ropes = ties.slice(0, paths.length).map((t, n) => ({
      tie: t,
      p: new Float64Array(POINTS * 2),
      q: new Float64Array(POINTS * 2),
      path: paths[n],
      a: pin(t[0]),
      b: pin(t[1]),
      shown: "",
      off: false,
    }));
    // strings not needed on this board stay hidden
    paths.forEach((el, n) => {
      el.setAttribute("display", n < ropes.length ? "inline" : "none");
    });
    ropes.forEach(show);
    tidy();
  };

  const start = () => {
    measure();
    if (!o.layout) {
      layout = arrange(w, h, k, o.board);
      o.onArrange(layout);
    }
    lay();
    bodies.forEach((b) => {
      const at = o.places[b.id];
      b.own = at ? { x: at.x, y: at.y } : null;
    });
    tie();
    restack();
    snap();
    if (o.from && !o.reduced) {
      // out of the folder, one after another
      const box = o.area.getBoundingClientRect();
      const fx = clamp(o.from.x - box.left, 0, w);
      const fy = clamp(o.from.y - box.top, 0, h);
      bodies.forEach((b, i) => {
        b.x = b.tx = fx;
        b.y = b.ty = fy;
        b.sc = 0.3;
        b.rot = b.base + (i % 2 ? 24 : -18);
        b.wait = 40 + i * 30;
      });
      ropes.forEach(seed);
      render();
    }
    kick();
  };

  /** the strings tied to card i, drawn a little stronger while it's carried */
  const mark = (i: number, on: boolean) => {
    for (const r of ropes)
      if (r.tie[0] === i || r.tie[1] === i)
        r.path.toggleAttribute("data-on", on);
  };

  /** a pin for one end of a string, in the layer of what it's pinned to:
   * a photo's pins stack with that photo (so a photo above it covers them),
   * the record's sit on the deck, under every photo */
  function pin(e: End) {
    const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    c.setAttribute("r", "2.6");
    (e === "zone" ? o.pins : o.cardPins[e]).append(c);
    return c;
  }

  /** a string and its two pins, shown or not */
  function show(r: Rope) {
    const on = r.off ? "none" : "inline";
    r.path.setAttribute("display", on);
    r.a.setAttribute("display", on);
    r.b.setAttribute("display", on);
  }

  /** with a photo on the record, the record's own string to it, or to a
   * photo already tied to it, would run beside another: those hide */
  function tidy() {
    const near = new Set<End>();
    if (placed >= 0)
      for (const { tie: t } of ropes) {
        if (t[0] === placed) near.add(t[1]);
        if (t[1] === placed) near.add(t[0]);
      }
    for (const r of ropes) {
      const [a, c] = r.tie;
      const card = a === "zone" ? c : c === "zone" ? a : -1;
      const off =
        placed >= 0 && card !== -1 && (card === placed || near.has(card));
      if (off === r.off) continue;
      r.off = off;
      show(r);
    }
  }

  /** card i is now where it is, by hand: keep it, and say so */
  const keep = (b: Body, i: number) => {
    b.own = toSheet(b.x, b.y);
    b.mode = "rest";
    b.vx = b.vy = 0;
    aim(b, i);
    // exactly where it was let go (not a hair off, after the round trip)
    b.tx = b.x;
    b.ty = b.y;
    o.onMove(b.id, b.own.x, b.own.y);
  };

  /** the pointer, in the board's own pixels */
  const at = (e: { clientX: number; clientY: number }): [number, number] => [
    e.clientX - drag.left,
    e.clientY - drag.top,
  ];

  // the paper the sheet is drawn on never scrolls (board.css: overflow
  // clip). where clip isn't supported (Safari 15 and older), tabbing to a
  // photo that sticks out, or scrollIntoView, would scroll it and shift the
  // whole board: it's put straight back, for as long as the board is open
  const paper = sheet.parentElement;
  const unscroll = () => {
    if (paper && (paper.scrollTop || paper.scrollLeft)) paper.scrollTo(0, 0);
  };
  paper?.addEventListener("scroll", unscroll, { passive: true });

  start();

  return {
    /** the window (or the board) changed size: dealt with once, on the
     * next frame, however many times it's said meanwhile (a zoom says it
     * a lot); the cards jump straight to their places, nothing animates */
    resize() {
      if (sized || gone) return;
      sized = requestAnimationFrame(() => {
        sized = 0;
        if (gone) return;
        const was = [w, h, sw, sh];
        measure();
        if (was[0] === w && was[1] === h && was[2] === sw && was[3] === sh)
          return;
        snap();
      });
    },

    /** a card to the front */
    raise,

    /** the photo on the record (the one there goes back), or none */
    setPlaced(i: number) {
      const was = placed;
      placed = i;
      if (was >= 0 && was !== i) {
        bodies[was].mode = bodies[was].mode === "drag" ? "drag" : "rest";
        aim(bodies[was], was);
      }
      if (i >= 0) {
        const b = bodies[i];
        if (b.mode !== "drag") b.mode = "rest";
        aim(b, i);
        raise(i);
      }
      tidy();
      kick();
    },

    /** every photo back where the board itself puts them, laid out afresh
     * for the room there is now (one on the record stays on it) */
    reset() {
      measure();
      layout = arrange(w, h, k, o.board);
      o.onArrange(layout);
      lay();
      for (const b of bodies) b.own = null;
      tie();
      bodies.forEach((b, i) => {
        if (b.mode !== "drag") aim(b, i);
      });
      ropes.forEach(seed);
      kick();
    },

    /** returns false if another pointer is already carrying a card */
    grab(i: number, e: PointerEvent) {
      if (!e.isPrimary || drag.i >= 0) return false;
      const b = bodies[i];
      // (the paper never stays scrolled: see unscroll; and once more here,
      // so the sheet's own box is what's on screen)
      unscroll();
      const box = o.area.getBoundingClientRect();
      drag.left = box.left;
      drag.top = box.top;
      const [px, py] = at(e);
      drag.i = i;
      drag.pointer = e.pointerId;
      drag.offX = px - b.x;
      drag.offY = py - b.y;
      drag.moved = false;
      drag.wasPlaced = i === placed;
      drag.samples = [{ t: e.timeStamp, x: px, y: py }];
      drag.touch = e.pointerType === "touch";
      raise(i);
      // (the scratch's sound is made or woken here, inside the press)
      scratch.prime();
      return true;
    },

    /** returns whether it has turned into a drag (past a few px) */
    move(e: PointerEvent) {
      if (drag.pointer !== e.pointerId || drag.i < 0) return false;
      const b = bodies[drag.i];
      const [px, py] = at(e);
      const first = drag.samples[0];
      if (!drag.moved) {
        const far = drag.touch ? 8 : 5;
        if (Math.hypot(px - first.x, py - first.y) < far) return false;
        drag.moved = true;
        b.mode = "drag";
        b.wait = 0;
        b.tsc = o.reduced ? 1 : LIFT;
        b.el.dataset.lifted = "";
        b.el.style.zIndex = "1000";
        o.cardPins[drag.i].style.zIndex = "1001";
        mark(drag.i, true);
      }
      const prev = drag.samples.at(-1) ?? first;
      const dt = Math.max(1, e.timeStamp - prev.t) / 1000;
      // how fast, smoothed a little (for its lean)
      b.vx += ((px - prev.x) / dt - b.vx) * 0.35;
      b.vy += ((py - prev.y) / dt - b.vy) * 0.35;
      [b.x, b.y] = keepIn(b, px - drag.offX, py - drag.offY);
      drag.samples.push({ t: e.timeStamp, x: px, y: py });
      while (drag.samples.length > 2 && e.timeStamp - drag.samples[0].t > 100)
        drag.samples.shift();
      const over = onDisc(b.x, b.y);
      o.zone.toggleAttribute("data-hot", over);
      // its caption gives way to the record's words while it's over it
      b.el.toggleAttribute("data-over", over);
      kick();
      return true;
    },

    /** let go (or the browser took the pointer); returns whether it was a drag */
    release(e: PointerEvent, cancelled: boolean) {
      if (drag.pointer !== e.pointerId || drag.i < 0) return false;
      const i = drag.i;
      const b = bodies[i];
      drag.i = -1;
      drag.pointer = -1;
      // no more scratching; a let-go (unlike a press, on a phone) may also
      // wake the sound for next time
      scratch.stop();
      if (!cancelled) scratch.wake();
      if (!drag.moved) {
        restack();
        return false;
      }
      delete b.el.dataset.lifted;
      delete b.el.dataset.over;
      mark(i, false);
      o.zone.removeAttribute("data-hot");
      restack();
      if (cancelled) {
        // the browser took the pointer (it wasn't let go): back to where
        // it was picked up from
        b.mode = "rest";
        b.vx = b.vy = 0;
        aim(b, i);
        kick();
        return true;
      }
      if (onDisc(b.x, b.y)) {
        // onto the record (where it was before is still its place)
        b.mode = "rest";
        b.vx *= 0.3;
        b.vy *= 0.3;
        // (back onto the record it came off: the song just carries on)
        if (!drag.wasPlaced) o.onDrop(b.id);
        aim(b, i);
        kick();
        return true;
      }
      if (drag.wasPlaced) {
        // off the record: it stays where it's dropped
        placed = -1;
        tidy();
        o.onDrop(null);
      }
      // anywhere else: right there, only its lean and size settle
      keep(b, i);
      kick();
      return true;
    },

    /** an arrow key: the card a few px over (anywhere, like a drag) */
    nudge(i: number, dx: number, dy: number) {
      if (i === placed) return;
      const b = bodies[i];
      const [x, y] = home(b);
      const [nx, ny] = keepIn(b, x + dx, y + dy);
      b.own = toSheet(nx, ny);
      b.mode = "rest";
      aim(b, i);
      raise(i);
      o.onMove(b.id, b.own.x, b.own.y);
      kick();
    },

    destroy() {
      gone = true;
      scratch.stop();
      paper?.removeEventListener("scroll", unscroll);
      cancelAnimationFrame(raf);
      cancelAnimationFrame(sized);
      raf = 0;
      sized = 0;
      // its pins were made here: they go with it
      for (const r of ropes) {
        r.a.remove();
        r.b.remove();
      }
    },
  };
}
