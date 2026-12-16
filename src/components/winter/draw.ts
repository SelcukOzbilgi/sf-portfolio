import type { Drawable, Options } from "roughjs/bin/core";
import { gen } from "@/components/sketch";
import type { Look } from "@/components/winter/look";

/*
 * winter, drawn the way the rest of the scene is: rough.js, a seed for
 * every shape. the page is white, so snow can't be white blobs; it is
 * pencil (or the page's blue) lines, scribbled in with a pale tint, and
 * where it lies on something coloured it is filled with the page's white
 * so it covers what it sits on.
 */

const WAVE = Math.PI * 2;
const n = (v: number) => Math.round(v * 100) / 100;

const WHITE = "#fff";

export type Pt = [number, number];

/** a heap of snow along the top of something, a touch wider than it */
export const mound = (
  x0: number,
  x1: number,
  base: number,
  high: number,
): Pt[] => {
  const steps = Math.max(4, Math.round((x1 - x0) / 2.5));
  const top: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    top.push([
      n(x0 + (x1 - x0) * t),
      n(base - high * Math.sin(Math.PI * t) ** 0.6),
    ]);
  }
  return top;
};

/** a cap of snow: the page's white under it, a pale scribble, a pencil top */
export const cap = (
  top: Pt[],
  base: number,
  look: Look,
  seed: number,
  scribble = true,
): Drawable[] => {
  const [x0] = top[0];
  const [x1] = top[top.length - 1];
  const shape: Pt[] = [[x0, n(base + 0.6)], ...top, [x1, n(base + 0.6)]];
  const out: Drawable[] = [
    gen.polygon(shape, {
      seed,
      roughness: 0.4,
      stroke: "none",
      fill: WHITE,
      fillStyle: "solid",
    }),
  ];
  if (scribble)
    out.push(
      gen.polygon(shape, {
        seed: seed + 1,
        roughness: 0.7,
        stroke: "none",
        fill: look.tint,
        fillStyle: "hachure",
        hachureGap: 2.4,
        hachureAngle: 62,
        fillWeight: 0.55,
      }),
    );
  out.push(
    gen.curve(top, {
      seed: seed + 2,
      roughness: 0.7,
      bowing: 0.4,
      stroke: look.ink,
      strokeWidth: 1.15,
    }),
  );
  return out;
};

/** something in the road to jump in winter: a snowman (viewBox 0 0 16 14) */
export const snowman = (look: Look): Drawable[] => [
  gen.circle(8, 10, 7.4, {
    seed: 321,
    roughness: 0.8,
    stroke: look.ink,
    strokeWidth: 1.1,
    fill: WHITE,
    fillStyle: "solid",
  }),
  gen.circle(8, 4.7, 5, {
    seed: 322,
    roughness: 0.8,
    stroke: look.ink,
    strokeWidth: 1.1,
    fill: WHITE,
    fillStyle: "solid",
  }),
  // a hat, a scarf, a carrot and a stick for an arm
  gen.rectangle(6.3, 0.5, 3.4, 1.9, {
    seed: 323,
    roughness: 0.7,
    stroke: "#141414",
    strokeWidth: 0.9,
    fill: "#141414",
    fillStyle: "hachure",
    hachureGap: 0.9,
  }),
  gen.line(5.6, 7.2, 10.4, 7.4, {
    seed: 324,
    roughness: 0.8,
    stroke: "#1f4fff",
    strokeWidth: 1.4,
  }),
  gen.line(9.9, 4.9, 12.6, 5.3, {
    seed: 325,
    roughness: 0.6,
    stroke: "#c8432b",
    strokeWidth: 1.2,
  }),
  gen.line(11.2, 9.2, 14.8, 6.6, {
    seed: 326,
    roughness: 0.9,
    stroke: "#9c9c9c",
    strokeWidth: 0.8,
  }),
];

/** a little snow on her back (viewBox 0 0 20 7) */
export const backSnow = (look: Look): Drawable[] =>
  cap(mound(1, 19, 6, 4.2), 6, look, 900, false);

/* ---------------------------------------------------------------- */
/* flakes                                                            */
/* ---------------------------------------------------------------- */

const ink = (seed: number): Options => ({
  seed,
  roughness: 0.5,
  bowing: 0.3,
  stroke: "currentColor",
  strokeWidth: 1.1,
  disableMultiStroke: true,
});

/** the six arms of a flake, with little branches off them (viewBox -6 -6 12 12) */
const crystal = (
  seed: number,
  arm: number,
  twigs: [number, number][],
): Drawable[] => {
  const out: Drawable[] = [];
  const turn = ((seed % 7) - 3) * 3;
  for (let k = 0; k < 3; k++) {
    const a = ((k * 60 + turn) / 360) * WAVE;
    const [dx, dy] = [Math.cos(a) * arm, Math.sin(a) * arm];
    out.push(gen.line(n(-dx), n(-dy), n(dx), n(dy), ink(seed + k)));
  }
  for (let k = 0; k < 6; k++) {
    const a = ((k * 60 + turn) / 360) * WAVE;
    for (const [at, long] of twigs) {
      const [px, py] = [Math.cos(a) * at, Math.sin(a) * at];
      for (const side of [-1, 1]) {
        const b = a + side * 0.85;
        out.push(
          gen.line(
            n(px),
            n(py),
            n(px + Math.cos(b) * long),
            n(py + Math.sin(b) * long),
            ink(seed + 10 + k * 4 + side),
          ),
        );
      }
    }
  }
  return out;
};

/**
 * six kinds of flake, each drawn once and pointed at by every copy; drawn
 * the first time winter asks for them, so autumn never pays for them
 */
let flakes: Drawable[][] | null = null;
export function flakeShapes(): Drawable[][] {
  if (!flakes) {
    flakes = [
      crystal(501, 5, [[2.8, 1.7]]),
      crystal(511, 5, [
        [2, 1.2],
        [3.6, 1.1],
      ]),
      crystal(521, 4.8, []),
      crystal(531, 5, [[3.7, 1.4]]),
      crystal(541, 3.4, []),
      [
        gen.circle(0, 0, 2.6, {
          ...ink(551),
          fill: "currentColor",
          fillStyle: "solid",
        }),
      ],
    ];
  }
  return flakes;
}
