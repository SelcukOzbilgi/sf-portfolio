import {
  arrange,
  CAPTION,
  type End,
  isNarrow,
  type Layout,
  placeOf,
  scaleFor,
  sizeOf,
  spotAt,
  type Tie,
  tiesFor,
  UNDER,
  underWidth,
  ZONE_LIFT,
  zoneSize,
} from "@/components/board/arrange";
import type { Pinned } from "@/content/board";

/*
 * everything on the board that moves, outside react: one loop, run only
 * while something is still moving, that springs the photos to where they
 * belong and swings the strings between them, and writes the result
 * straight onto the page (transforms, and the strings' paths).
 *
 * a photo that's picked up grows a little and leans into the way it's
 * going; let go, it slides on with what speed it had, slows, bounces softly
 * off the board's edges and settles. dropped on the record it springs into
 * place there. each string is a short chain of points with a little slack,
 * pulled down and tied at both ends to the edges of what it joins, so it
 * sags, trails and swings as they move. with reduced motion nothing slides,
 * leans or swings: things are simply where they're put.
 */

const STEP = 1 / 120; // seconds, per step of the springs and strings
const POINTS = 9; // per string
const GRAVITY = 1500; // px/s², on the strings
const SLACK = 1.045; // a string is this much longer than the gap it spans
const LIFT = 1.045; // a photo, picked up
const LEAN = 0.011; // degrees of lean per px/s
const MAX_LEAN = 10;
const FRICTION = 6.5; // per second, sliding after it's let go
const BOUNCE = 0.42; // what's left of the speed off an edge
const MAX_FLING = 1500; // px/s
const PIN_IN = 5; // a string's pin sits this far inside the card's edge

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
  mode: "rest" | "drag" | "glide";
  wait: number; // ms, on the way in, before it heads for its place
  fx: number;
  fy: number;
  shown: string;
};

type Rope = {
  tie: Tie;
  p: Float64Array;
  q: Float64Array;
  path: SVGPathElement;
  a: SVGCircleElement | undefined;
  b: SVGCircleElement | undefined;
  shown: string;
  /** hidden for now (it would run beside another one) */
  off: boolean;
};

export type MotionOpts = {
  area: HTMLElement;
  zone: HTMLElement;
  cards: HTMLElement[];
  strings: SVGSVGElement;
  pins: SVGSVGElement;
  board: readonly Pinned[];
  layout: Layout | null;
  /** where the board came out of (the folder), in window pixels */
  from: { x: number; y: number } | null;
  reduced: boolean;
  /** laid out for the first time */
  onArrange: (layout: Layout) => void;
  /** a card came to rest somewhere new */
  onMove: (id: string, fx: number, fy: number) => void;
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

export function createMotion(o: MotionOpts) {
  let w = 0;
  let h = 0;
  let k = 1;
  let z = 0; // the record's frame, px
  let zx = 0;
  let zy = 0;
  let raf = 0;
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
    // caught mid-slide: letting go counts as a drag, not a press
    caught: false,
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
    shown: "",
  }));

  /** the room, the scale, and the sizes of everything in it */
  const measure = () => {
    w = o.area.clientWidth;
    h = o.area.clientHeight;
    k = scaleFor(w, h, o.board);
    z = zoneSize(k);
    zx = w / 2;
    zy = h / 2 - ZONE_LIFT;
    o.area.style.setProperty("--s", k.toFixed(4));
    o.area.style.setProperty("--z", `${z}px`);
    o.area.style.setProperty("--uw", `${underWidth(w)}px`);
    o.strings.setAttribute("viewBox", `0 0 ${w} ${h}`);
    o.pins.setAttribute("viewBox", `0 0 ${w} ${h}`);
    bodies.forEach((b, i) => {
      const [a, c] = sizeOf(o.board[i], i);
      b.cw = a * k;
      b.ch = c * k;
    });
  };

  const home = (b: Body) =>
    placeOf({ fx: b.fx, fy: b.fy, r: 0 }, w, h, b.cw, b.ch);
  /** how small a photo gets to sit on the record */
  const fit = (b: Body) => (z * 0.78) / Math.max(b.cw, b.ch);
  const inZone = (x: number, y: number) =>
    Math.abs(x - zx) < z * 0.62 && Math.abs(y - zy) < z * 0.62;

  /** where each card is headed, now (its place, or the record) */
  const aim = (b: Body, i: number) => {
    if (i === placed) {
      b.tx = zx - z * 0.12;
      b.ty = zy;
      b.tsc = fit(b);
      b.trot = -2;
    } else {
      [b.tx, b.ty] = home(b);
      b.tsc = 1;
      b.trot = b.base;
    }
  };

  const restack = () => {
    order.forEach((i, n) => {
      o.cards[i].style.zIndex = String(10 + n);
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
      const dx = toward[0] - zx;
      const dy = toward[1] - zy;
      const t = z / 2 / Math.max(Math.abs(dx), Math.abs(dy), 1e-6);
      return [zx + dx * t, zy + dy * t];
    };
    const pa = at(a, cb);
    const pb = at(b, ca);
    return [pa[0], pa[1], pb[0], pb[1]];
  };

  /** a string laid out hanging, at rest */
  const seed = (r: Rope) => {
    const [ax, ay, bx, by] = ends(r.tie);
    const sag = Math.min(40, Math.hypot(bx - ax, by - ay) * 0.12);
    for (let j = 0; j < POINTS; j++) {
      const t = j / (POINTS - 1);
      const x = ax + (bx - ax) * t;
      const y = ay + (by - ay) * t + Math.sin(Math.PI * t) * sag;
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
      const [ax, ay, bx, by] = ends(r.tie);
      const { p, q } = r;
      const n = POINTS - 1;
      p[0] = ax;
      p[1] = ay;
      p[n * 2] = bx;
      p[n * 2 + 1] = by;
      q[0] = ax;
      q[1] = ay;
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
      const seg = (Math.hypot(bx - ax, by - ay) * SLACK + 4) / n;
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
    const [ax, ay, bx, by] = ends(r.tie);
    const sag = Math.min(36, Math.hypot(bx - ax, by - ay) * 0.1);
    for (let j = 0; j < POINTS; j++) {
      const t = j / (POINTS - 1);
      r.p[j * 2] = ax + (bx - ax) * t;
      r.p[j * 2 + 1] = ay + (by - ay) * t + 4 * t * (1 - t) * sag;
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
    } else if (b.mode === "glide") {
      const f = Math.exp(-FRICTION * STEP);
      b.vx *= f;
      b.vy *= f;
      b.x += b.vx * STEP;
      b.y += b.vy * STEP;
      // soft bounces off the board's edges (its caption stays in too)
      const hw = (b.cw * b.sc) / 2;
      const hh = (b.ch * b.sc) / 2;
      if (b.x < hw || b.x > w - hw) {
        b.x = clamp(b.x, hw, w - hw);
        b.vx *= -BOUNCE;
      }
      if (b.y < hh || b.y > h - hh - CAPTION) {
        b.y = clamp(b.y, hh, h - hh - CAPTION);
        b.vy *= -BOUNCE;
      }
      b.trot = b.base + clamp(b.vx * LEAN * 0.6, -MAX_LEAN, MAX_LEAN);
      if (Math.hypot(b.vx, b.vy) < 24) settle(b);
    } else {
      [b.x, b.vx] = spring(b.x, b.vx, b.tx, 260, 26);
      [b.y, b.vy] = spring(b.y, b.vy, b.ty, 260, 26);
    }
    [b.rot, b.vr] = spring(b.rot, b.vr, b.trot, 260, 19);
    [b.sc, b.vs] = spring(b.sc, b.vs, b.tsc, 420, 24);
  };

  /** the record (and what's under it) keeps itself clear: a card left on
   * it is moved off, the shortest way that keeps it on the board */
  const clear = (b: Body, x: number, y: number): [number, number] => {
    const m = 14;
    const uw = underWidth(w);
    const hw = b.cw / 2 + m;
    const top = b.ch / 2 + m;
    const bot = b.ch / 2 + CAPTION + m;
    const l = zx - Math.max(z / 2, uw / 2) - hw;
    const r = zx + Math.max(z * 0.8, uw / 2) + hw;
    const t = zy - z / 2 - bot;
    const btm = zy + z / 2 + UNDER + top;
    if (x <= l || x >= r || y <= t || y >= btm) return [x, y];
    const ways: [number, number, number][] = [
      [x - l, l, y],
      [r - x, r, y],
      [y - t, x, t],
      [btm - y, x, btm],
    ];
    const fits = ways.filter(
      ([, nx, ny]) =>
        nx >= b.cw / 2 &&
        nx <= w - b.cw / 2 &&
        ny >= b.ch / 2 &&
        ny <= h - b.ch / 2 - CAPTION,
    );
    const [, nx, ny] = (fits.length ? fits : ways).sort(
      (u, v) => u[0] - v[0],
    )[0];
    return [nx, ny];
  };

  /** a card that has slid to a stop: that's its place now */
  const settle = (b: Body, keep = false) => {
    b.mode = "rest";
    const [x, y] = keep ? [b.x, b.y] : clear(b, b.x, b.y);
    const s = spotAt(x, y, w, h, b.cw, b.ch);
    b.fx = s.fx;
    b.fy = s.fy;
    const i = bodies.indexOf(b);
    aim(b, i);
    o.onMove(b.id, s.fx, s.fy);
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
        r.a?.setAttribute("cx", f(p[0]));
        r.a?.setAttribute("cy", f(p[1]));
        r.b?.setAttribute("cx", f(p[n]));
        r.b?.setAttribute("cy", f(p[n + 1]));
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

  const start = () => {
    measure();
    if (!o.layout) {
      layout = arrange(w, h, k, o.board);
      o.onArrange(layout);
    }
    bodies.forEach((b) => {
      const spot = layout[b.id] ?? { fx: 0.5, fy: 0.5, r: 0 };
      b.fx = spot.fx;
      b.fy = spot.fy;
      b.base = spot.r;
    });
    const ties = tiesFor(
      bodies.map((b) => home(b)),
      w,
      h,
      isNarrow(w, h, k),
    );
    const paths = [...o.strings.querySelectorAll("path")];
    const dots = [...o.pins.querySelectorAll("circle")];
    ropes = ties.slice(0, paths.length).map((tie, n) => ({
      tie,
      p: new Float64Array(POINTS * 2),
      q: new Float64Array(POINTS * 2),
      path: paths[n],
      a: dots[n * 2],
      b: dots[n * 2 + 1],
      shown: "",
      off: false,
    }));
    // strings (and pins) not needed on this board stay hidden
    paths.forEach((el, n) => {
      el.setAttribute("display", n < ropes.length ? "inline" : "none");
    });
    dots.forEach((el, n) => {
      el.setAttribute("display", n < ropes.length * 2 ? "inline" : "none");
    });
    restack();
    tidy();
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

  /** with a photo on the record, the record's own string to it, or to a
   * photo already tied to it, would run beside another: those hide */
  const tidy = () => {
    const near = new Set<End>();
    if (placed >= 0)
      for (const { tie } of ropes) {
        if (tie[0] === placed) near.add(tie[1]);
        if (tie[1] === placed) near.add(tie[0]);
      }
    for (const r of ropes) {
      const [a, c] = r.tie;
      const card = a === "zone" ? c : c === "zone" ? a : -1;
      const off =
        placed >= 0 && card !== -1 && (card === placed || near.has(card));
      if (off === r.off) continue;
      r.off = off;
      const show = off ? "none" : "inline";
      r.path.setAttribute("display", show);
      r.a?.setAttribute("display", show);
      r.b?.setAttribute("display", show);
    }
  };

  /** the pointer, in the board's own pixels */
  const at = (e: { clientX: number; clientY: number }): [number, number] => [
    e.clientX - drag.left,
    e.clientY - drag.top,
  ];

  start();

  return {
    /** the window (or the board) changed size */
    resize() {
      const was = [w, h];
      measure();
      if (was[0] === w && was[1] === h) return;
      snap();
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

    /** returns false if another pointer is already carrying a card */
    grab(i: number, e: PointerEvent) {
      if (!e.isPrimary || drag.i >= 0) return false;
      const b = bodies[i];
      // caught mid-slide: it stops where it is
      drag.caught = b.mode === "glide";
      if (drag.caught) {
        b.vx = b.vy = 0;
        b.mode = "rest";
        b.tx = b.x;
        b.ty = b.y;
      }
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
        mark(drag.i, true);
      }
      const prev = drag.samples.at(-1) ?? first;
      const dt = Math.max(1, e.timeStamp - prev.t) / 1000;
      // how fast, smoothed a little
      b.vx += ((px - prev.x) / dt - b.vx) * 0.35;
      b.vy += ((py - prev.y) / dt - b.vy) * 0.35;
      b.x = clamp(px - drag.offX, 0, w);
      b.y = clamp(py - drag.offY, 0, h);
      drag.samples.push({ t: e.timeStamp, x: px, y: py });
      while (drag.samples.length > 2 && e.timeStamp - drag.samples[0].t > 100)
        drag.samples.shift();
      const over = inZone(b.x, b.y);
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
      if (!drag.moved) {
        restack();
        // a slide stopped by a press: it stays there, and isn't played
        if (!drag.caught) return false;
        // stopped over the record: that's a drop; anywhere else it stays
        // just where it was stopped
        if (inZone(b.x, b.y) && i !== placed) {
          o.onDrop(b.id);
          aim(b, i);
        } else settle(b, true);
        kick();
        return true;
      }
      delete b.el.dataset.lifted;
      delete b.el.dataset.over;
      mark(i, false);
      o.zone.removeAttribute("data-hot");
      restack();
      if (cancelled) {
        // the browser took the pointer: back to where it was
        b.mode = "rest";
        b.vx = b.vy = 0;
        aim(b, i);
        kick();
        return true;
      }
      const over = inZone(b.x, b.y);
      if (over) {
        b.mode = "rest";
        b.vx *= 0.3;
        b.vy *= 0.3;
        // (back onto the record it came off: the song just carries on)
        if (!drag.wasPlaced) o.onDrop(b.id);
        aim(b, i);
        kick();
        return true;
      }
      // how fast it was going over the last moment (nothing, if the
      // pointer had stopped)
      const s = drag.samples;
      const end = s.at(-1);
      const begin = s[0];
      let vx = 0;
      let vy = 0;
      if (end && begin && e.timeStamp - end.t < 60 && end.t > begin.t) {
        const dt = (end.t - begin.t) / 1000;
        vx = (end.x - begin.x) / dt;
        vy = (end.y - begin.y) / dt;
        const v = Math.hypot(vx, vy);
        if (v > MAX_FLING) {
          vx *= MAX_FLING / v;
          vy *= MAX_FLING / v;
        }
      }
      if (drag.wasPlaced) {
        // off the record: it stays where it's dropped
        placed = -1;
        tidy();
        o.onDrop(null);
      }
      b.tsc = 1;
      if (o.reduced) {
        settle(b);
      } else {
        b.vx = vx;
        b.vy = vy;
        b.mode = "glide";
      }
      kick();
      return true;
    },

    /** an arrow key: the card a few px over */
    nudge(i: number, dx: number, dy: number) {
      if (i === placed) return;
      const b = bodies[i];
      const [x, y] = home(b);
      // (not onto the record: it moves round it)
      const [nx, ny] = clear(b, x + dx, y + dy);
      const s = spotAt(nx, ny, w, h, b.cw, b.ch);
      b.fx = s.fx;
      b.fy = s.fy;
      b.mode = "rest";
      aim(b, i);
      raise(i);
      o.onMove(b.id, s.fx, s.fy);
      kick();
    },

    destroy() {
      gone = true;
      cancelAnimationFrame(raf);
      raf = 0;
    },
  };
}
