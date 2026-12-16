import type { Drawable } from "roughjs/bin/core";
import { gen, Paths } from "@/components/sketch";
import { backSnow } from "@/components/winter/draw";
import type { Look } from "@/components/winter/look";

/*
 * an istanbul street cat, a ginger tabby, to run along the quay in place of
 * the horse. she is drawn once per picture, the way everything else on the
 * page is drawn (rough.js, a seed each), into a <defs> block; the scene
 * shows one picture at a time with a single <use>, so a frame costs one
 * attribute and nothing is drawn while she runs.
 *
 * the pictures, all facing right in a 60 x 40 box with her feet at 38.5:
 *   0 to RUN-1  a rotary gallop, after the sequence muybridge photographed
 *               (animal locomotion, 1887, "cat galloping"): gathered in the
 *               air with all four feet under her and the back bowed; the
 *               back feet land one after the other well forward and drive
 *               back while the spine straightens; stretched out in the air,
 *               front legs reaching, back legs pushed out behind; the front
 *               feet land one after the other and she vaults over them,
 *               folding up again. the head stays level and the tail
 *               streams out behind with a wave running down it
 *   POSE.crouch sunk on all four, about to go
 *   POSE.leap   stretched out flat in the air
 *   POSE.reach  coming down, front paws reaching for the ground
 *   POSE.land   the landing crouch, front paws down, back end still high
 *   POSE.sit    sitting on the quay, tail curled round her front paws
 */

export const CAT_W = 60;
export const CAT_H = 40;
export const GROUND = 38.5;

export const RUN = 12; // pictures in one stride
/** the pictures after the stride */
export const POSE = {
  crouch: RUN,
  leap: RUN + 1,
  reach: RUN + 2,
  land: RUN + 3,
  sit: RUN + 4,
} as const;
export const POSES = RUN + 5;

/** ground covered in one stride, in widths of her box; the stance below is
    drawn to match, so her planted paws keep pace with the road */
export const STRIDE = 1;

const COAT = "#e0861f";
const RUST = "#a34a1e"; // her outline and stripes
const FAR = "#b9692c"; // the legs on the far side, a shade darker
const INK = "#141414";
const PENCIL = "#9c9c9c";

type Pt = [number, number];
const n = (v: number) => Math.round(v * 100) / 100;
const P = (p: Pt) => `${n(p[0])} ${n(p[1])}`;
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
const WAVE = Math.PI * 2;
const RAD = Math.PI / 180;
const rot = (p: Pt, about: Pt, deg: number): Pt => {
  const c = Math.cos(deg * RAD);
  const s = Math.sin(deg * RAD);
  const x = p[0] - about[0];
  const y = p[1] - about[1];
  return [about[0] + x * c - y * s, about[1] + x * s + y * c];
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// the page's white under every coloured part, so the scene behind doesn't
// show through the gaps in her scribbled coat
const BLANK = {
  roughness: 0.4,
  stroke: "none",
  fill: "#fff",
  fillStyle: "solid",
};

const pen = (colour: string, seed: number, weight: number) => ({
  seed,
  roughness: 0.55,
  bowing: 0.6,
  stroke: colour,
  strokeWidth: weight,
  disableMultiStroke: true,
});

/* ---------------------------------------------------------------- */
/* a pose, and how to draw one                                        */
/* ---------------------------------------------------------------- */

export type Pose = {
  shoulder: Pt;
  hip: Pt;
  arch: number; // how far the back bows up between them
  head: Pt;
  nod: number; // degrees, + is nose down
  front: [Pt, Pt]; // where the near and far front paws are
  wrist: [number, number]; // lean of each front foot: + puts the wrist ahead
  hind: [Pt, Pt]; // where the near and far back paws are
  heel: [number, number]; // lean of each back foot: + puts the hock ahead
  tail: number; // degrees, + lifts it
  wave: number; // where the wave running down the tail has got to, 0 to 1
};

/** the joint of a two-part limb from a to b; bend +1 puts it behind */
const joint = (
  a: Pt,
  b: Pt,
  l1: number,
  l2: number,
  bend: 1 | -1,
): [Pt, Pt] => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.hypot(dx, dy) || 0.01;
  const far = Math.min(l1 + l2 - 0.05, Math.max(Math.abs(l1 - l2) + 0.05, d));
  const end: Pt = d > far ? [a[0] + (dx / d) * far, a[1] + (dy / d) * far] : b;
  const cos = (l1 * l1 + far * far - l2 * l2) / (2 * l1 * far);
  const turn = Math.atan2(dy, dx) + bend * Math.acos(Math.min(1, cos));
  return [[a[0] + l1 * Math.cos(turn), a[1] + l1 * Math.sin(turn)], end];
};

/**
 * a limb drawn twice, rust under coat, so it reads as a leg with an edge;
 * `sharp` keeps the corners (a back leg's hock) instead of rounding them
 */
const limb = (
  points: Pt[],
  seed: number,
  near: boolean,
  sharp = false,
): Drawable[] => {
  const pts = points.map(([x, y]): [number, number] => [n(x), n(y)]);
  const line = (o: ReturnType<typeof pen>) =>
    sharp
      ? gen.linearPath(pts, { ...o, roughness: 0.35 })
      : gen.curve(pts, { ...o, roughness: 0.4 });
  if (!near) return [line(pen(FAR, seed, 2))];
  return [line(pen(RUST, seed, 2.8)), line(pen(COAT, seed, 1.4))];
};

const paw = (at: Pt, seed: number, near: boolean) =>
  gen.ellipse(n(at[0] + 0.5), n(at[1] - 0.5), 2.6, 1.7, {
    ...pen(near ? RUST : FAR, seed, 0.9),
    fill: near ? COAT : FAR,
    fillStyle: "solid",
  });

/** a foot from the paw up to its joint, leaning `deg` from upright */
const foot = (to: Pt, deg: number, long: number): Pt => [
  to[0] + long * Math.sin(deg * RAD),
  to[1] - long * Math.cos(deg * RAD),
];

/**
 * shoulder, elbow (pointing back), wrist, paw. if the paw is out of reach
 * the whole foot comes up short with the leg, rather than stretching it
 */
const frontLeg = (
  shoulder: Pt,
  to: Pt,
  lean: number,
  seed: number,
  near: boolean,
) => {
  const wrist = foot(to, lean, 2.8);
  const [elbow, got] = joint(shoulder, wrist, 7.6, 7.6, 1);
  const end = add(to, [got[0] - wrist[0], got[1] - wrist[1]]);
  return [
    ...limb([shoulder, elbow, got, end], seed, near),
    paw(end, seed + 1, near),
  ];
};

/** hip, knee (pointing forward), the high hock (pointing back), paw */
const hindLeg = (
  hip: Pt,
  to: Pt,
  lean: number,
  seed: number,
  near: boolean,
) => {
  const hock = foot(to, lean, 5.6);
  const [knee, got] = joint(hip, hock, 7, 6.6, -1);
  const end = add(to, [got[0] - hock[0], got[1] - hock[1]]);
  return [
    ...limb([hip, knee, got, end], seed, near, true),
    paw(end, seed + 1, near),
  ];
};

/** a point along a quadratic curve */
const quad = (a: Pt, c: Pt, b: Pt, t: number): Pt => [
  (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0],
  (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1],
];

const head = (at: Pt, nod: number, seed: number, shut = false): Drawable[] => {
  const p = (dx: number, dy: number): [number, number] => {
    const q = rot([at[0] + dx, at[1] + dy], at, nod);
    return [n(q[0]), n(q[1])];
  };
  const coat = {
    ...pen(RUST, seed, 1),
    fill: COAT,
    fillStyle: "hachure",
    hachureGap: 1.1,
    fillWeight: 0.6,
    hachureAngle: -30,
  };
  const [ex, ey] = p(2.3, -1.2);
  const [nx, ny] = p(4.9, 0.7);
  const left = [p(-3.6, -2.2), p(-2.9, -7.8), p(-0.2, -3.4)];
  const right = [p(0.4, -3.2), p(2.7, -8.2), p(4, -2.2)];
  const [mx, my] = p(3.7, 1.4);
  return [
    gen.polygon(left, { ...BLANK, seed }),
    gen.polygon(right, { ...BLANK, seed }),
    gen.ellipse(n(at[0]), n(at[1]), 10.4, 8.6, { ...BLANK, seed }),
    gen.ellipse(mx, my, 3.6, 2.7, { ...BLANK, seed }),
    gen.polygon([p(-3.6, -2.2), p(-2.9, -7.8), p(-0.2, -3.4)], {
      ...coat,
      seed: seed + 1,
    }),
    gen.polygon([p(0.4, -3.2), p(2.7, -8.2), p(4, -2.2)], {
      ...coat,
      seed: seed + 2,
    }),
    gen.ellipse(n(at[0]), n(at[1]), 10.4, 8.6, { ...coat, seed }),
    // a muzzle, pushed a little forward of the round of the head
    gen.ellipse(...p(3.7, 1.4), 3.6, 2.7, { ...coat, seed: seed + 3 }),
    // the tabby m on her brow
    gen.linearPath([p(-1.2, -2.2), p(-0.4, -3.4), p(0.4, -2.4), p(1.2, -3.4)], {
      ...pen(RUST, seed + 4, 0.7),
    }),
    // her eye, or with it shut a little curve, as cats close them
    shut
      ? gen.curve([p(1.4, -1.4), p(2.3, -0.7), p(3.2, -1.3)], {
          ...pen(INK, seed + 5, 0.7),
          roughness: 0.3,
        })
      : gen.ellipse(n(ex), n(ey), 1.5, 1.1, {
          ...pen(INK, seed + 5, 0.5),
          fill: INK,
          fillStyle: "solid",
        }),
    gen.circle(n(nx), n(ny), 1, {
      ...pen(INK, seed + 6, 0.4),
      fill: INK,
      fillStyle: "solid",
    }),
    gen.line(...p(4.4, 1.8), ...p(9.2, 0.9), pen(PENCIL, seed + 7, 0.45)),
    gen.line(...p(4.4, 2.2), ...p(9, 3.2), pen(PENCIL, seed + 8, 0.45)),
  ];
};

/**
 * her tail, out behind and a little up, with a wave running down it from
 * the root to the tip; rings on it
 */
const tail = (root: Pt, lift: number, wave: number, seed: number) => {
  const pts: Pt[] = [];
  for (let i = 0; i <= 5; i++) {
    const along = i * 2.9;
    const sway = 1.6 * (i / 5) * Math.sin(WAVE * wave - i * 1.1);
    pts.push(rot(add(root, [-along, -0.5 * i + sway]), root, -lift));
  }
  // the tip turns up a little
  const [ax, ay] = pts[4];
  const [bx, by] = pts[5];
  pts.push([bx + (bx - ax) * 0.4, by + (by - ay) * 0.4 - 1.2]);
  const out = limb(pts, seed, true);
  for (const i of [1, 2, 3, 4]) {
    const a = pts[i];
    const b = pts[i + 1];
    const m: Pt = [lerp(a[0], b[0], 0.5), lerp(a[1], b[1], 0.5)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (-(b[1] - a[1]) / len) * 1.5;
    const ny = ((b[0] - a[0]) / len) * 1.5;
    out.push(
      gen.line(
        n(m[0] - nx),
        n(m[1] - ny),
        n(m[0] + nx),
        n(m[1] + ny),
        pen(RUST, seed + 10 + i, 1.1),
      ),
    );
  }
  return out;
};

/** where the snow sits on her back: the top of the bow, along it */
const backAt = (s: Pose) => {
  const rump = add(s.hip, [-2.2, -4.4]);
  const withers = add(s.shoulder, [0.5, -5]);
  const top: Pt = [
    (rump[0] + withers[0]) / 2,
    (rump[1] + withers[1]) / 2 - s.arch,
  ];
  return { rump, withers, top };
};

export const drawPose = (s: Pose, seed: number): Drawable[] => {
  const { rump, withers, top } = backAt(s);
  const neck = add(s.head, rot([-3, -1.6], [0, 0], s.nod));
  const throat = add(s.head, rot([-0.4, 3.4], [0, 0], s.nod));
  const chest = add(s.shoulder, [3.2, 4]);
  const under = add(s.hip, [-0.4, 4.8]);
  const belly: Pt = [
    (chest[0] + under[0]) / 2,
    (chest[1] + under[1]) / 2 + 1.4 - s.arch * 0.2,
  ];
  const haunch = add(s.hip, [-6.2, 0.6]);
  const body = `M ${P(rump)} Q ${P(top)} ${P(withers)} Q ${P(add(withers, [1.6, -0.6]))} ${P(neck)} L ${P(throat)} Q ${P(add(chest, [1.2, -1.4]))} ${P(chest)} Q ${P(belly)} ${P(under)} Q ${P(haunch)} ${P(rump)} Z`;

  const out: Drawable[] = [];
  // the far legs first, behind her
  out.push(
    ...frontLeg(
      add(s.shoulder, [-1.2, 0.6]),
      s.front[1],
      s.wrist[1],
      seed + 10,
      false,
    ),
    ...hindLeg(add(s.hip, [-1.2, 0.6]), s.hind[1], s.heel[1], seed + 20, false),
  );
  out.push(...tail(add(s.hip, [-4, -2.4]), s.tail, s.wave, seed + 30));
  out.push(
    gen.path(body, { ...BLANK, seed }),
    gen.path(body, {
      ...pen(RUST, seed, 1.1),
      fill: COAT,
      fillStyle: "hachure",
      hachureGap: 1.25,
      fillWeight: 0.6,
      hachureAngle: -48,
    }),
  );
  // stripes down from the line of her back
  for (const [k, t] of [0.22, 0.4, 0.58, 0.76].entries()) {
    const at = quad(rump, top, withers, t);
    const dir = quad(rump, top, withers, t + 0.02);
    const tx = dir[0] - at[0];
    const ty = dir[1] - at[1];
    const len = Math.hypot(tx, ty) || 1;
    const deep = 3.4 - k * 0.3;
    out.push(
      gen.line(
        n(at[0]),
        n(at[1] + 0.3),
        n(at[0] - (ty / len) * deep - 0.6),
        n(at[1] + (tx / len) * deep + 0.3),
        pen(RUST, seed + 40 + k, 1.2),
      ),
    );
  }
  out.push(
    ...hindLeg(s.hip, s.hind[0], s.heel[0], seed + 50, true),
    ...frontLeg(s.shoulder, s.front[0], s.wrist[0], seed + 60, true),
    ...head(s.head, s.nod, seed + 70),
  );
  return out;
};

/* ---------------------------------------------------------------- */
/* the run                                                            */
/* ---------------------------------------------------------------- */

const cyc = (t: number) => ((t % 1) + 1) % 1;
/** a smooth hump at a point in the stride, `w` wide either side */
const bump = (t: number, at: number, w: number) => {
  let d = Math.abs(cyc(t - at));
  d = Math.min(d, 1 - d);
  return d < w ? 0.5 + 0.5 * Math.cos((Math.PI * d) / w) : 0;
};

/** the ground goes by this far per stride, in the units of her box */
const ROAD = CAT_W * STRIDE;

type Swing = [number, number, number][]; // time, x, lift
/**
 * one paw over a stride: down on the road from `down` to `up` (sliding back
 * with it), then carried forward through `swing` to land at `x` again
 */
const paws = (down: number, up: number, x: number, swing: Swing) => {
  const off: Pt = [x - ROAD * (up - down), 0];
  const keys: [number, number, number][] = [
    [up, off[0], 0],
    ...swing,
    [down + 1, x, 0],
  ];
  return (t: number): Pt => {
    let u = cyc(t - down) + down;
    if (u < up) return [x - ROAD * (u - down), GROUND];
    if (u < keys[0][0]) u += 1;
    let i = 0;
    while (i < keys.length - 2 && u > keys[i + 1][0]) i++;
    const [t0, x0, y0] = keys[i];
    const [t1, x1, y1] = keys[i + 1];
    // catmull-rom through the neighbours, so the paw moves in a curve
    const [, xa, ya] = keys[Math.max(0, i - 1)];
    const [, xb, yb] = keys[Math.min(keys.length - 1, i + 2)];
    const f = (u - t0) / (t1 - t0);
    const cr = (a: number, b: number, c: number, d: number) =>
      0.5 *
      (2 * b +
        (-a + c) * f +
        (2 * a - 5 * b + 4 * c - d) * f * f +
        (-a + 3 * b - 3 * c + d) * f * f * f);
    return [cr(xa, x0, x1, xb), GROUND - Math.max(0, cr(ya, y0, y1, yb))];
  };
};

// where the paws go, in her box (the road slides under at ROAD a stride).
// the front feet are down for a little over a quarter of the stride, from
// well ahead of the shoulder to well behind it; then they flick back, fold
// up under the chest while she's gathered, and swing far forward to reach
const FRONT = paws(0.45, 0.72, 51, [
  [0.8, 32, 4.5],
  [0.9, 33.5, 8.5],
  [1.02, 39, 9.5],
  [1.14, 47, 9],
  [1.26, 54, 7],
  [1.36, 56, 4],
  [1.42, 53, 1.2],
]);
// the back feet land well forward under her belly, drive back past the hip,
// are pushed out far behind, then fold (hock high) and come forward again
const HIND = paws(0.06, 0.34, 30, [
  [0.42, 6, 3],
  [0.5, 3.5, 6.5],
  [0.6, 7, 10],
  [0.72, 15, 11],
  [0.84, 24, 8.5],
  [0.94, 29.5, 4],
  [1.02, 31, 1.2],
]);

/** an angle through a stride, between keys */
const angles = (keys: [number, number][]) => (t: number) => {
  const u = cyc(t);
  let i = 0;
  while (i < keys.length - 2 && u > keys[i + 1][0]) i++;
  const [t0, a] = keys[i];
  const [t1, b] = keys[i + 1];
  const f = (u - t0) / (t1 - t0);
  return lerp(a, b, f * f * (3 - 2 * f));
};
// the front foot: the wrist behind the paw while it lands and reaches,
// ahead of it pushing off, and the paw flicked right up behind after
const WRIST = angles([
  [0, 95],
  [0.18, -20],
  [0.3, -50],
  [0.4, -50],
  [0.45, -35],
  [0.55, -15],
  [0.65, 25],
  [0.72, 60],
  [0.8, 120],
  [0.92, 130],
  [1, 95],
]);
// the back foot: the hock behind the paw when it lands, ahead of it as the
// heel lifts and the leg drives back, the foot trailing as it comes forward
const HEEL = angles([
  [0, -25],
  [0.06, -30],
  [0.2, -10],
  [0.3, 20],
  [0.36, 45],
  [0.44, 65],
  [0.5, 75],
  [0.6, 70],
  [0.72, 50],
  [0.85, 20],
  [0.95, -20],
  [1, -25],
]);

const LAG = 0.06; // each far foot comes down a moment after its near one

const runPose = (t: number): Pose => {
  // 1 gathered (back bowed, hips forward), 0 stretched out
  const fold = 0.5 + 0.5 * Math.cos(WAVE * (t + 0.04));
  const shoulder: Pt = [42 - 2 * fold, 21.8 + 0.9 * bump(t, 0.6, 0.14)];
  const hip: Pt = [19 + 4 * fold, 23 + 0.8 * bump(t, 0.2, 0.14)];
  return {
    shoulder,
    hip,
    arch: 0.2 + 5.2 * fold,
    // her head stays level while the rest of her folds and stretches
    head: [shoulder[0] + 8.4, 17.4 + 0.4 * bump(t, 0.6, 0.14)],
    nod: -1 + 2 * fold,
    front: [FRONT(t), add(FRONT(t - LAG), [-1.4, 0])],
    wrist: [WRIST(t), WRIST(t - LAG)],
    hind: [HIND(t), add(HIND(t - LAG), [-1.4, 0])],
    heel: [HEEL(t), HEEL(t - LAG)],
    tail: 8 + 6 * fold,
    wave: t,
  };
};

/* ---------------------------------------------------------------- */
/* the jump, and sitting                                              */
/* ---------------------------------------------------------------- */

const crouch: Pose = {
  shoulder: [41, 25],
  hip: [20, 24.4],
  arch: 3.6,
  head: [49.4, 20.4],
  nod: 2,
  front: [
    [45, GROUND],
    [43.4, GROUND],
  ],
  wrist: [-15, -15],
  hind: [
    [25, GROUND],
    [23.4, GROUND],
  ],
  heel: [-40, -38],
  tail: 12,
  wave: 0.2,
};

const leap: Pose = {
  shoulder: [43, 21.4],
  hip: [18, 22.2],
  arch: -0.3,
  head: [51.4, 17],
  nod: -4,
  front: [
    [58, 29],
    [56.6, 30.2],
  ],
  wrist: [-70, -65],
  hind: [
    [1, 30],
    [2.2, 31.2],
  ],
  heel: [62, 60],
  tail: 4,
  wave: 0.5,
};

const reach: Pose = {
  shoulder: [43, 22],
  hip: [19, 21],
  arch: 1.6,
  head: [51.4, 17.6],
  nod: 4,
  front: [
    [50, 37.4],
    [48.4, 37.8],
  ],
  wrist: [-35, -30],
  hind: [
    [25, 31],
    [23.6, 32],
  ],
  heel: [80, 85],
  tail: 14,
  wave: 0.75,
};

const land: Pose = {
  shoulder: [43, 25.2],
  hip: [19.5, 23],
  arch: 3,
  head: [51.4, 20.4],
  nod: 6,
  front: [
    [49, GROUND],
    [47.4, GROUND],
  ],
  wrist: [-20, -15],
  hind: [
    [27, 35],
    [25.6, 36],
  ],
  heel: [30, 40],
  tail: 18,
  wave: 0.95,
};

/**
 * sitting on the quay, looking out at the water, tail round her feet, in the
 * layers the life page moves on their own: the far front leg, her body (with
 * the haunch and back paw), the near front leg, the tail, the head. `shut`
 * closes her eye, `flick` lifts the tip of her tail
 */
export const sittingParts = (
  seed: number,
  { shut = false, flick = false } = {},
) => {
  const coat = (s: number) => ({
    ...pen(RUST, s, 1.1),
    fill: COAT,
    fillStyle: "hachure",
    hachureGap: 1.25,
    fillWeight: 0.6,
    hachureAngle: -48,
  });
  const at: Pt = [38.6, 13.6];
  const body = `M 15.5 ${GROUND} Q 11.5 27 21 22.6 Q 27 19.6 33.6 18.8 Q 34.6 15.2 ${P(add(at, [-2.8, -1.2]))} L ${P(add(at, [-0.4, 3.4]))} Q 41.6 21 39.4 27.4 L 38.4 ${GROUND - 0.6} Z`;
  const far: Drawable[] = [
    // the far front leg, just showing behind the near one
    ...limb(
      [
        [35.6, 26],
        [35.4, 32],
        [35.2, GROUND - 0.4],
      ],
      seed + 1,
      false,
    ),
    paw([35.2, GROUND], seed + 2, false),
  ];
  const trunk: Drawable[] = [
    gen.path(body, { ...BLANK, seed }),
    gen.path(body, coat(seed)),
  ];
  for (const [k, [x0, y0, x1, y1]] of [
    [21.5, 23.2, 23.4, 26.2],
    [25.4, 21.4, 26.6, 24.6],
    [29.4, 20.2, 30, 23.4],
  ].entries())
    trunk.push(gen.line(x0, y0, x1, y1, pen(RUST, seed + 10 + k, 1.2)));
  trunk.push(
    // her haunch, and the back paw tucked in front of it
    gen.ellipse(22.8, 32.6, 12, 10, { ...BLANK, seed }),
    gen.ellipse(22.8, 32.6, 12, 10, {
      ...pen(RUST, seed + 20, 1),
      fill: COAT,
      fillStyle: "hachure",
      hachureGap: 1.25,
      fillWeight: 0.6,
      hachureAngle: 40,
    }),
    gen.arc(22.8, 32.6, 7.6, 6.2, Math.PI * 1.1, Math.PI * 1.6, false, {
      ...pen(RUST, seed + 21, 1),
    }),
    gen.arc(22.8, 32.6, 4.2, 3.4, Math.PI * 1.1, Math.PI * 1.7, false, {
      ...pen(RUST, seed + 22, 0.9),
    }),
    paw([30, GROUND], seed + 23, true),
  );
  const near: Drawable[] = [
    ...limb(
      [
        [37.6, 24],
        [38.6, 31],
        [39.4, GROUND - 0.4],
      ],
      seed + 24,
      true,
    ),
    paw([39.6, GROUND], seed + 25, true),
  ];
  // the tail, out behind her and back round along the ground; flicked, the
  // tip comes up off the ground in front of her paws
  const tip: Pt[] = flick
    ? [
        [41.6, 37.4],
        [44.2, 33.4],
        [43.4, 30.2],
      ]
    : [
        [42.6, 38.4],
        [44.6, 35.8],
      ];
  const tail: Drawable[] = [
    ...limb(
      [[16.4, 36.6], [11.2, 37.6], [14, 39.3], [24, 39.5], [34, 39.4], ...tip],
      seed + 30,
      true,
    ),
    gen.line(12, 36.4, 11.6, 39.4, pen(RUST, seed + 31, 1.1)),
    gen.line(21, 37.8, 21.4, 40.8, pen(RUST, seed + 32, 1.1)),
    gen.line(31, 37.9, 31.2, 40.9, pen(RUST, seed + 33, 1.1)),
  ];
  return { far, trunk, near, tail, head: head(at, 0, seed + 40, shut) };
};

const sitting = (seed: number): Drawable[] => {
  const { far, trunk, near, tail, head } = sittingParts(seed);
  return [...far, ...trunk, ...near, ...tail, ...head];
};

const POSE_OF = (i: number): Pose | null =>
  i < RUN
    ? runPose(i / RUN)
    : i === POSE.crouch
      ? crouch
      : i === POSE.leap
        ? leap
        : i === POSE.reach
          ? reach
          : i === POSE.land
            ? land
            : null;

/** where the snow on her back goes in each picture, as a transform */
export const SNOW_AT: string[] = Array.from({ length: POSES }, (_, i) => {
  const pose = POSE_OF(i);
  // sitting, it lies across her shoulders
  const { top, rump, withers } = pose
    ? backAt(pose)
    : {
        top: [25.6, 19.6] as Pt,
        rump: [21, 22.6] as Pt,
        withers: [33, 18.6] as Pt,
      };
  const tilt = Math.atan2(withers[1] - rump[1], withers[0] - rump[0]) / RAD;
  // the snow is drawn 20 across with its base at 6 (see backSnow)
  return `translate(${n(top[0])} ${n(top[1] + 0.9)}) rotate(${n(tilt)}) scale(0.6) translate(-10 -6)`;
});

let drawn: Drawable[][] | null = null;
/** every picture, drawn the first time they're asked for */
export const catPictures = () => {
  if (!drawn)
    drawn = Array.from({ length: POSES }, (_, i) => {
      const pose = POSE_OF(i);
      // a seed per picture, so the line wobbles a little as she moves
      return pose ? drawPose(pose, 1200 + i * 100) : sitting(2900);
    });
  return drawn;
};

/**
 * the cat, every picture of her in <defs> and one of them shown. the scene
 * swaps the <use>'s href (and moves the snow) each frame; see scenes.tsx
 */
export function Cat({ id, look }: { id: string; look?: Look }) {
  const pictures = catPictures();
  return (
    <svg
      className="cat"
      viewBox={`0 0 ${CAT_W} ${CAT_H}`}
      aria-hidden="true"
      overflow="visible"
    >
      <defs>
        {pictures.map((shapes, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed pictures
          <g key={i} id={`${id}-${i}`}>
            <Paths shapes={shapes} />
          </g>
        ))}
      </defs>
      <use className="cat-pose" href={`#${id}-0`} />
      {look && (
        <g className="cat-snow-at" transform={SNOW_AT[0]}>
          <g className="back-snow">
            <Paths shapes={backSnow(look)} />
          </g>
        </g>
      )}
    </svg>
  );
}

/** just the sitting cat, for a page where she doesn't move */
export function SittingCat({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox={`0 0 ${CAT_W} ${CAT_H}`}
      aria-hidden="true"
      overflow="visible"
    >
      <Paths shapes={catPictures()[POSE.sit]} />
    </svg>
  );
}

/** a little puff of snow kicked up where she lands (viewBox 0 0 24 8) */
export const puff = (look: Look): Drawable[] =>
  (
    [
      [5, 5.6, 4.2],
      [10.4, 4.2, 5.4],
      [16, 4.8, 4.6],
      [20.4, 6, 3],
    ] as const
  ).map(([x, y, d], k) =>
    gen.circle(x, y, d, {
      ...pen(look.ink, 3100 + k, 0.6),
      roughness: 0.8,
      fill: "#fff",
      fillStyle: "solid",
    }),
  );
