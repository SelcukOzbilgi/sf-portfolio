import type { Drawable } from "roughjs/bin/core";
import { gen } from "@/components/sketch";
import { cap, mound, type Pt } from "@/components/winter/draw";
import type { Look } from "@/components/winter/look";
import { hatch, ledge, n, PENCIL, pen } from "./bridge";

/*
 * istanbul around the bridge, where san francisco used to be. kız
 * kulesi where alcatraz was, a bosphorus ferry (vapur) for the sailing
 * boats, the ortaköy mosque on the quay at the foot of the tower, and a
 * few gulls, the ferry's smoke and the gulls behind it, fishing boats.
 * the town on the hills is in skyline.tsx, the shore in shore.ts.
 */

const INK = "#141414";
const RED = "#c8432b";
const YELLOW = "#fdb515";
const GULL = "#5f646b";
const DARK = "#6e6e6e";
const WINDOW = "#5a5550";
const STONE = "#c9c2b5";
const LEAD = "#7d868e";
const ROCK = "#8d857a";

/** the page's white, so whatever is behind doesn't show through */
const white = (seed: number) => ({
  seed,
  roughness: 0.3,
  stroke: "none",
  fill: "#fff",
  fillStyle: "solid",
});

/** white with a dark pencil edge */
const edged = (seed: number) => ({
  ...white(seed),
  stroke: DARK,
  strokeWidth: 0.9,
  roughness: 0.6,
});

/** a bosphorus ferry: a dark hull, two white decks, the funnel (facing left) */
export function vapur(x: number, sea: number, seed: number): Drawable[] {
  const w = 22; // half its length
  const out: Drawable[] = [
    // the page's white behind it, so the shore doesn't show through
    gen.polygon(
      [
        [x - w, sea - 2],
        [x - w, sea - 8],
        [x - w + 4, sea - 8],
        [x - w + 4, sea - 13],
        [x - w + 9, sea - 13],
        [x - w + 9, sea - 20],
        [x - w + 15, sea - 20],
        [x - w + 15, sea - 17],
        [x + 1.5, sea - 17],
        [x + 1.5, sea - 26.5],
        [x + 5.1, sea - 26.5],
        [x + 5.1, sea - 17],
        [x + w - 9, sea - 17],
        [x + w - 9, sea - 13],
        [x + w - 4, sea - 13],
        [x + w - 4, sea - 8],
        [x + w, sea - 6],
        [x + w - 4, sea - 2],
      ],
      white(seed + 40),
    ),
    // the hull, its bow out to the left
    gen.path(
      `M ${x - w} ${sea - 8} L ${x + w - 3} ${sea - 8} L ${x + w} ${sea - 6} L ${x + w - 4} ${sea - 2} L ${x - w + 5} ${sea - 2} Z`,
      { ...hatch(INK, seed, 1.3), strokeWidth: 1 },
    ),
    // the lower deck, with its row of windows
    gen.rectangle(x - w + 4, sea - 13, w * 2 - 8, 5, pen(PENCIL, seed + 1, 1)),
    // the upper deck and the wheelhouse forward on it
    gen.rectangle(
      x - w + 9,
      sea - 17,
      w * 2 - 18,
      4,
      pen(PENCIL, seed + 2, 0.9),
    ),
    gen.rectangle(x - w + 9, sea - 20, 6, 3, pen(PENCIL, seed + 3, 0.9)),
    // the funnel: buff, with a black top
    gen.rectangle(x + 1.5, sea - 25, 3.6, 8, {
      ...hatch(YELLOW, seed + 4, 1),
      strokeWidth: 0.9,
    }),
    gen.rectangle(x + 1.5, sea - 26.5, 3.6, 1.8, hatch(INK, seed + 5, 0.8)),
    // a mast with a flag at the stern
    gen.line(
      x + w - 4,
      sea - 8,
      x + w - 4,
      sea - 19,
      pen(PENCIL, seed + 6, 0.8),
    ),
    gen.polygon(
      [
        [x + w - 4, sea - 19],
        [x + w + 0.5, sea - 18],
        [x + w - 4, sea - 16.8],
      ],
      { ...hatch(RED, seed + 7, 0.8), strokeWidth: 0.7 },
    ),
  ];
  for (let wx = x - w + 6.5; wx < x + w - 5; wx += 3.2) {
    out.push(
      gen.line(n(wx), sea - 11.6, n(wx + 1.4), sea - 11.6, {
        ...pen(PENCIL, seed + 20 + Math.round(wx), 0.9),
        roughness: 0.3,
      }),
    );
  }
  return out;
}

/** a little snow on the ferry's top deck */
export const vapurSnow = (x: number, sea: number, look: Look) => [
  ...ledge(x - 13, x + 13, sea - 17, 0.9, look, 720, 1.6),
];

/**
 * kız kulesi, alone on its islet off üsküdar, big enough to know at a
 * glance: the rocks and the quay wall round them, a low stone building
 * with a lead dome on one side and a lower one on the other, and the
 * white tower: arched windows, a cornice, the glazed lantern (lit, like
 * alcatraz's light), its lead cone and a flag. white underneath, so the
 * bridge behind doesn't show through.
 */
export function kizKulesi(x: number, sea: number): Drawable[] {
  const at = (dx: number, dy: number): Pt => [n(x + dx), n(sea + dy)];
  const rock = [
    at(-38, 0),
    at(-33, -4),
    at(-24, -7),
    at(22, -7),
    at(33, -4),
    at(38, 0),
  ];
  const tower = [at(-7, -11), at(7, -11), at(6.4, -45), at(-6.4, -45)];
  const cone = [at(-6.4, -56), at(6.4, -56), at(0, -70)];
  const out: Drawable[] = [
    // the islet and its quay wall
    gen.polygon(rock, white(120)),
    gen.polygon(rock, { ...hatch(ROCK, 121, 1.5), strokeWidth: 1 }),
    gen.rectangle(x - 27, sea - 11, 54, 4, edged(122)),
    // the low building on the left and its dome
    gen.rectangle(x - 25, sea - 23, 17, 12, edged(123)),
    gen.rectangle(x - 25, sea - 23, 17, 12, {
      ...hatch(STONE, 124, 2),
      stroke: "none",
      fillWeight: 0.55,
    }),
    gen.arc(x - 16.5, sea - 23, 9, 9, Math.PI, Math.PI * 2, true, {
      ...hatch(LEAD, 125, 1.1),
      stroke: DARK,
      strokeWidth: 0.9,
    }),
    gen.line(x - 16.5, sea - 27.5, x - 16.5, sea - 30, pen(DARK, 126, 0.7)),
    // and the lower one on the right
    gen.rectangle(x + 8, sea - 18, 17, 7, edged(127)),
    gen.rectangle(x + 8, sea - 18, 17, 7, {
      ...hatch(STONE, 128, 2),
      stroke: "none",
      fillWeight: 0.55,
    }),
    // the tower, white stone
    gen.polygon(tower, white(130)),
    gen.polygon(tower, {
      ...hatch("#cfc8bb", 131, 2.4),
      stroke: DARK,
      strokeWidth: 1.1,
      fillWeight: 0.5,
    }),
    gen.rectangle(x - 8, sea - 47.5, 16, 2.5, edged(132)),
    // the lantern, glazed and lit, and the gallery round it
    gen.rectangle(x - 5, sea - 56, 10, 8.5, edged(133)),
    gen.circle(x, sea - 51.7, 4, hatch(YELLOW, 134, 1)),
    gen.line(x - 1.8, sea - 55.5, x - 1.8, sea - 48, pen(DARK, 135, 0.5)),
    gen.line(x + 1.8, sea - 55.5, x + 1.8, sea - 48, pen(DARK, 136, 0.5)),
    gen.line(x - 9, sea - 47.5, x + 9, sea - 47.5, pen(DARK, 137, 1.1)),
    // the cone, the pole and the flag
    gen.polygon(cone, {
      ...hatch(LEAD, 138, 1.1),
      stroke: DARK,
      strokeWidth: 0.9,
    }),
    gen.line(x, sea - 70, x, sea - 77, pen(DARK, 139, 0.8)),
    gen.polygon([at(0, -77), at(5, -75.6), at(0, -74.2)], {
      ...hatch(RED, 140, 0.8),
      strokeWidth: 0.7,
    }),
  ];
  // arched windows: on the tower, and along the buildings
  const arch = (wx: number, wy: number, seed: number) =>
    gen.path(
      `M ${n(wx)} ${n(wy)} L ${n(wx)} ${n(wy - 2.6)} Q ${n(wx + 0.8)} ${n(wy - 3.9)} ${n(wx + 1.6)} ${n(wy - 2.6)} L ${n(wx + 1.6)} ${n(wy)}`,
      { ...pen(WINDOW, seed, 0.6), roughness: 0.3 },
    );
  for (const [i, dy] of [-19, -28, -37].entries())
    out.push(
      arch(x - 3.2, sea + dy, 150 + i),
      arch(x + 1.6, sea + dy, 155 + i),
    );
  for (const [i, dx] of [-23, -19, -13.6, -11.4].entries())
    out.push(arch(x + dx, sea - 13.5, 160 + i));
  for (const [i, dx] of [10.5, 15.5, 20.5].entries())
    out.push(arch(x + dx, sea - 12, 165 + i));
  return out;
}

/** snow on kız kulesi: the quay, the roofs, the dome, the cornice, the cone */
export const kizSnow = (x: number, sea: number, look: Look): Drawable[] => {
  const at = (dx: number, dy: number): Pt => [n(x + dx), n(sea + dy)];
  const dome: Pt[] = [];
  for (let i = 1; i < 8; i++) {
    const t = Math.PI + (Math.PI * i) / 8;
    dome.push(at(-16.5 + 4.9 * Math.cos(t), -23 + 4.9 * Math.sin(t)));
  }
  const flat = (
    x0: number,
    x1: number,
    y: number,
    high: number,
    seed: number,
  ) =>
    cap(
      mound(n(x + x0), n(x + x1), n(sea + y), high),
      n(sea + y),
      look,
      seed,
      false,
    );
  return [
    ...flat(-27.3, -7, -11, 1.6, 730),
    ...flat(7, 27.3, -11, 1.4, 731),
    ...flat(-25.3, -21, -23, 1.4, 732),
    ...flat(-12, -7.7, -23, 1.4, 733),
    ...flat(7.7, 25.3, -18, 1.5, 734),
    ...flat(-8.3, 8.3, -47.5, 1.3, 735),
    // the dome and the cone: white along the top, under a line of ink
    gen.polygon(
      [...dome, ...dome.map(([dx, dy]) => [dx, n(dy + 1.2)] as Pt).reverse()],
      white(736),
    ),
    gen.linearPath(dome, pen(look.ink, 737, 0.7)),
    gen.polygon(
      [
        at(-3.9, -61.4),
        at(0, -70.4),
        at(3.9, -61.4),
        at(1.9, -62.4),
        at(0, -61.6),
        at(-1.9, -62.4),
      ],
      {
        ...white(738),
        stroke: look.ink,
        strokeWidth: 0.7,
        roughness: 0.5,
      },
    ),
  ];
};

/**
 * the ortaköy mosque on its quay at the european foot of the bridge, in
 * front of a tower, as in the postcards: a square hall of pale stone with
 * tall arched windows, one dome on a drum, a slender minaret either side
 * reaching past the road behind it. white underneath, so the bridge behind
 * doesn't show through.
 */
export const MOSQUE = {
  half: 19, // the hall, either side of the middle
  hall: 19, // how tall
  drum: 3.5,
  dome: 14, // its radius
  minaret: 27, // how far out the minarets stand
  balcony: 34, // how high the balcony is
  tip: 50, // how high the point of a minaret is
};

export function ortakoy(cx: number, quay: number): Drawable[] {
  const m = MOSQUE;
  const roof = quay - m.hall;
  const drum = roof - m.drum;
  const white = {
    roughness: 0.3,
    stroke: "none",
    fill: "#fff",
    fillStyle: "solid",
  };
  const out: Drawable[] = [
    // the page's white behind all of it
    gen.rectangle(cx - m.half - 1, drum, (m.half + 1) * 2, quay - drum, {
      ...white,
      seed: 340,
    }),
    gen.arc(cx, drum, m.dome * 2, m.dome * 2, Math.PI, Math.PI * 2, true, {
      ...white,
      seed: 341,
    }),
    // the hall, its cornice, and the drum
    gen.rectangle(cx - m.half, roof, m.half * 2, m.hall, pen(PENCIL, 300, 1.1)),
    gen.line(
      cx - m.half - 1.6,
      roof,
      cx + m.half + 1.6,
      roof,
      pen(PENCIL, 301, 1.3),
    ),
    gen.line(cx - m.half, quay - 4, cx + m.half, quay - 4, {
      ...pen(PENCIL, 302, 0.5),
      roughness: 0.4,
    }),
    gen.rectangle(
      cx - m.dome + 1,
      drum,
      (m.dome - 1) * 2,
      m.drum,
      pen(PENCIL, 303, 0.9),
    ),
    // the dome, hatched grey like lead, and its finial
    gen.arc(cx, drum, m.dome * 2, m.dome * 2, Math.PI, Math.PI * 2, true, {
      ...hatch(PENCIL, 304, 1.7),
      strokeWidth: 1.1,
    }),
    gen.line(cx, drum - m.dome, cx, drum - m.dome - 3.4, pen(PENCIL, 305, 0.9)),
  ];
  // little windows round the drum
  for (let x = cx - m.dome + 3; x < cx + m.dome - 2; x += 2.6) {
    out.push(
      gen.line(n(x), drum + 0.8, n(x), drum + 2.2, {
        ...pen(PENCIL, 350 + Math.round(x), 0.6),
        roughness: 0.3,
      }),
    );
  }
  // the big arched windows across the front
  for (const [i, wx] of [cx - 12, cx, cx + 12].entries()) {
    out.push(
      gen.path(
        `M ${wx - 3.4} ${quay - 1.5} L ${wx - 3.4} ${roof + 6.5} Q ${wx} ${roof + 1.4} ${wx + 3.4} ${roof + 6.5} L ${wx + 3.4} ${quay - 1.5}`,
        pen(PENCIL, 310 + i, 0.8),
      ),
      gen.line(wx, quay - 1.5, wx, roof + 4, {
        ...pen(PENCIL, 314 + i, 0.45),
        roughness: 0.3,
      }),
    );
  }
  // the minarets: a white shaft, the balcony, the pencil point
  for (const [i, side] of [-1, 1].entries()) {
    const mx = cx + side * m.minaret;
    const ball = quay - m.balcony;
    const tip = quay - m.tip;
    out.push(
      gen.rectangle(mx - 1.3, ball + 1, 2.6, m.balcony - 1, {
        ...pen(PENCIL, 320 + i, 0.9),
        fill: "#fff",
        fillStyle: "solid",
      }),
      gen.rectangle(mx - 1, tip + 6, 2, ball + 1 - (tip + 6), {
        ...pen(PENCIL, 322 + i, 0.8),
        fill: "#fff",
        fillStyle: "solid",
      }),
      gen.rectangle(mx - 2.6, ball, 5.2, 1.3, pen(PENCIL, 324 + i, 0.9)),
      gen.polygon(
        [
          [mx - 1.4, tip + 6],
          [mx, tip],
          [mx + 1.4, tip + 6],
        ],
        { ...hatch(PENCIL, 326 + i, 0.9), strokeWidth: 0.8 },
      ),
    );
  }
  return out;
}

/** the quay along the water at the foot of the tower */
export const quay = (x0: number, x1: number, y: number, sea: number) => [
  gen.line(x0, y, x1, y, pen(PENCIL, 330, 1.2)),
  gen.line(x0, y, x0 - 3, sea + 1, pen(PENCIL, 331, 0.9)),
  gen.line(x1, y, x1 + 3, sea + 1, pen(PENCIL, 332, 0.9)),
  gen.line(x0 + 2, y + 2.2, x1 - 2, y + 2.2, {
    ...pen(PENCIL, 333, 0.45),
    roughness: 0.4,
  }),
];

/**
 * snow on the mosque, deeper each layer: over the dome, along the roof
 * either side of the drum, on both balconies and along the quay
 */
export function ortakoySnow(
  cx: number,
  quayY: number,
  quayFrom: number,
  quayTo: number,
  depth: number,
  look: Look,
  seed: number,
): Drawable[] {
  const m = MOSQUE;
  const roof = quayY - m.hall;
  const drum = roof - m.drum;
  // a cap following the dome's curve, a little proud of it
  const top: Pt[] = [];
  const lift = 0.7 + 1.2 * depth;
  for (let a = 196; a <= 344; a += 12) {
    const t = (a / 180) * Math.PI;
    top.push([
      n(cx + (m.dome + lift * 0.3) * Math.cos(t)),
      n(drum + (m.dome + lift) * Math.sin(t)),
    ]);
  }
  const base = n(drum - m.dome * Math.sin((16 / 180) * Math.PI));
  const out: Drawable[] = [
    ...cap(top, base, look, seed),
    ...cap(
      mound(cx - m.half - 1.6, cx - m.dome + 1, roof, 1.5 * depth),
      roof,
      look,
      seed + 5,
      false,
    ),
    ...cap(
      mound(cx + m.dome - 1, cx + m.half + 1.6, roof, 1.5 * depth),
      roof,
      look,
      seed + 8,
      false,
    ),
    ...ledge(quayFrom, quayTo, quayY, depth, look, seed + 12, 2.2),
  ];
  for (const [i, side] of [-1, 1].entries()) {
    const mx = cx + side * m.minaret;
    const ball = quayY - m.balcony;
    out.push(
      ...cap(
        mound(mx - 3, mx + 3, ball + 0.2, 0.8 + 0.7 * depth),
        ball + 0.2,
        look,
        seed + 20 + i,
        false,
      ),
    );
  }
  return out;
}

/** a gull, wings out: two little arcs (x, y the middle of it) */
export const gull = (x: number, y: number, size: number, seed: number) =>
  gen.path(
    `M ${n(x - size)} ${n(y)} Q ${n(x - size / 2)} ${n(y - size * 0.55)} ${x} ${y} Q ${n(x + size / 2)} ${n(y - size * 0.55)} ${n(x + size)} ${n(y)}`,
    { ...pen(GULL, seed, 1), roughness: 0.6 },
  );

/**
 * a gull in one of three poses: soaring (wings up in an m), gliding (flat,
 * drooping a little), or the wings coming down
 */
export const gullPose = (
  x: number,
  y: number,
  size: number,
  pose: "soar" | "glide" | "down",
  seed: number,
) => {
  if (pose === "soar") return gull(x, y, size, seed);
  const tip = pose === "glide" ? size * 0.18 : size * 0.6;
  const bend = pose === "glide" ? -size * 0.12 : size * 0.1;
  return gen.path(
    `M ${n(x - size)} ${n(y + tip)} Q ${n(x - size / 2)} ${n(y + bend)} ${x} ${y} Q ${n(x + size / 2)} ${n(y + bend)} ${n(x + size)} ${n(y + tip)}`,
    { ...pen(GULL, seed, 1), roughness: 0.6 },
  );
};

/**
 * the gulls that follow a ferry, after the simit people throw them: a
 * couple close over the stern, the rest strung out behind and above
 */
export function ferryGulls(x: number, sea: number, seed: number): Drawable[] {
  const deck = sea - 17;
  const flock: [number, number, number, "soar" | "glide" | "down"][] = [
    [14, -5, 2.6, "down"],
    [21, -9, 3, "glide"],
    [27, -4, 2.4, "soar"],
    [34, -13, 3.4, "soar"],
    [43, -8, 2.8, "glide"],
    [52, -15, 3.2, "down"],
  ];
  return flock.map(([dx, dy, size, pose], i) =>
    gullPose(x + dx, deck + dy, size, pose, seed + i),
  );
}

/** smoke from the funnel, drifting back over the stern in loose loops */
export function smoke(x: number, sea: number, seed: number): Drawable[] {
  const puffs: [number, number, number, string][] = [
    [4.6, -29.4, 1.2, "#a8a8a8"],
    [8.4, -31.2, 1.7, "#b4b4b4"],
    [13.4, -32.4, 2.2, "#c0c0c0"],
    [19.6, -33, 2.7, "#cccccc"],
  ];
  return puffs.map(([dx, dy, r, colour], i) =>
    gen.arc(
      n(x + dx),
      n(sea + dy),
      r * 2,
      r * 1.6,
      0.4,
      Math.PI * 2 - 0.2,
      false,
      {
        ...pen(colour, seed + i, 0.8),
        roughness: 1,
      },
    ),
  );
}

/**
 * a fishing boat: a kayık (pointed, upswept at both ends) or a flatter
 * sandal, with a man at the oars or with a rod
 */
export function kayik(
  x: number,
  sea: number,
  kind: "kayik" | "sandal",
  seed: number,
): Drawable[] {
  const half = kind === "kayik" ? 6 : 4.5;
  const lift = kind === "kayik" ? 2.2 : 0.8;
  const y = sea - 1.6;
  const out: Drawable[] = [
    gen.path(
      `M ${n(x - half)} ${n(y - lift)} Q ${n(x - half * 0.6)} ${n(y + 2)} ${x} ${n(y + 2)} Q ${n(x + half * 0.6)} ${n(y + 2)} ${n(x + half)} ${n(y - lift)} L ${n(x - half)} ${n(y - lift)} Z`,
      { ...hatch("#8a6a4a", seed, 1.2), strokeWidth: 0.9 },
    ),
    // the man: a body, a head
    gen.line(x, y - 0.4, x + 0.4, y - 3.6, pen(INK, seed + 1, 1)),
    gen.circle(x + 0.5, y - 4.4, 1.3, hatch(INK, seed + 2, 0.6)),
  ];
  if (kind === "kayik")
    out.push(
      gen.line(x + 0.2, y - 2.4, x - 4.5, y + 1.6, pen(INK, seed + 3, 0.6)),
      gen.line(x + 0.2, y - 2.4, x + 4.8, y + 1.4, pen(INK, seed + 4, 0.6)),
    );
  else
    out.push(
      gen.line(x + 0.4, y - 2.8, x + 7, y - 7.5, pen(INK, seed + 3, 0.5)),
      gen.line(x + 7, y - 7.5, x + 7.4, y + 1, {
        ...pen(PENCIL, seed + 4, 0.35),
        roughness: 0.3,
      }),
    );
  return out;
}
