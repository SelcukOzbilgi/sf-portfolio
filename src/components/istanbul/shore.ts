import type { Drawable } from "roughjs/bin/core";
import { gen } from "@/components/sketch";
import type { Look } from "@/components/winter/look";
import { ledge, n, PENCIL } from "./bridge";
import {
  type Building,
  blank,
  box,
  DARK,
  FLOOR,
  flatSnow,
  hipped,
  LEAD,
  LINE,
  line,
  plain,
  WINDOW,
  wall,
} from "./buildings";

/*
 * down by the water: the yalıs (the old wooden mansions along
 * the bosphorus, long and low, two storeys under a wide-eaved hipped roof,
 * the upper floor hung out over the water on brackets, boathouse arches in
 * the ground floor), the trees that stand between the villages, and the
 * quay with its piles, piers and lamps.
 *
 * the shapes and colours follow .notes/bogaz-referanslari.md: ox-blood
 * (aşı boyası), white, cream, pink, ochre, grey-blue; tile or lead roofs.
 */

const YALI_TILES = "#b8654a";
const TRUNK = "#6b5a4a";
const PINE = "#6f8f6a";
const PINE_LINE = "#5f7f64";

export type Yali = {
  w: number;
  floors: number; // 1 for a boathouse wing
  wall: string;
  edge?: string; // its outline, if not the pencil
  pale?: boolean; // a white one: only a whisper of hatching
  roof: "tiles" | "lead";
  bays: number; // cumbas: none, one in the middle, or one at each end
  arches: number; // boathouse arches in the ground floor
  chimneys: number;
  towers?: boolean; // a corner tower at each end (mabeyinci faik bey)
};

const BASE = 1.5; // the stone plinth it stands on

/** a yalı, standing on the quay at (0, 0), its front to the water */
export function yali(
  k: Yali,
  seed: number,
  winter: boolean,
  look: Look,
): Building {
  const { w } = k;
  const ground = -(BASE + FLOOR);
  const high = BASE + k.floors * FLOOR;
  const over = k.floors > 1 ? 1.4 : 0; // the upper floors hang out
  const eave = over + 2; // and the roof further still
  const edge = k.edge ?? LINE;
  const skin = (s: number) => ({
    ...wall(k.wall, s, k.pale ? 2.6 : 1.6),
    stroke: edge,
    fillWeight: k.pale ? 0.4 : 0.6,
  });
  const out: Drawable[] = [
    gen.polygon(box(-eave, 0, w + eave, -high - 3.4), blank(seed)),
    gen.rectangle(0, -BASE, w, BASE, plain(seed + 1)),
    gen.polygon(box(0, -BASE, w, ground), skin(seed + 2)),
  ];
  if (k.floors > 1) {
    out.push(gen.polygon(box(-over, ground, w + over, -high), skin(seed + 3)));
    // the brackets under the overhang
    for (const [i, x] of [-over, w + over].entries())
      out.push(
        gen.line(
          x,
          ground,
          x + (i ? -over : over),
          ground + 1.8,
          line(edge, seed + 4 + i, 0.6),
        ),
      );
  }
  // where the boathouse arches go
  const arches =
    k.arches === 1
      ? [w / 2]
      : k.arches === 2
        ? [w * 0.25, w * 0.75]
        : k.arches === 3
          ? [w / 4, w / 2, (w * 3) / 4]
          : [];
  const aw = k.floors === 1 ? 6 : 3.2;
  const ah = k.floors === 1 ? 4 : 2.6;
  // the windows: tall dark ticks, a row on each floor, even about the middle
  const bays = Math.max(3, Math.round(w / 4.8));
  const pitch = w / bays;
  for (let f = 0; f < k.floors; f++) {
    const y = -BASE - f * FLOOR;
    for (let b = 0; b < bays; b++) {
      const x = n(pitch * (b + 0.5));
      if (f === 0 && arches.some((a) => Math.abs(a - x) < aw / 2 + 0.8))
        continue;
      out.push(
        gen.line(x, n(y - 1.3), x, n(y - 4.3), {
          ...line(WINDOW, seed + 10 + f * 31 + b, 1),
          roughness: 0.25,
        }),
      );
    }
  }
  for (const [i, a] of arches.entries())
    out.push(
      gen.path(
        `M ${n(a - aw / 2)} 0 L ${n(a - aw / 2)} ${n(-ah * 0.55)} Q ${n(a)} ${n(-ah * 1.3)} ${n(a + aw / 2)} ${n(-ah * 0.55)} L ${n(a + aw / 2)} 0 Z`,
        { ...wall(DARK, seed + 60 + i, 1.2), stroke: DARK, strokeWidth: 0.8 },
      ),
    );
  // the cumbas: a bay up the upper floors, on brackets, with windows close
  const cumbas =
    k.bays === 1 ? [w / 2] : k.bays === 2 ? [w * 0.16, w * 0.84] : [];
  const cw = k.bays === 2 ? 8 : 10;
  for (const [i, c] of cumbas.entries()) {
    const s = seed + 70 + i * 9;
    out.push(
      gen.polygon(box(c - cw / 2, ground, c + cw / 2, -high), {
        ...blank(s),
        stroke: edge,
        strokeWidth: 0.9,
        roughness: 0.6,
      }),
      gen.polygon(box(c - cw / 2, ground, c + cw / 2, -high), {
        ...skin(s + 1),
        stroke: "none",
      }),
    );
    for (const dx of [-cw / 2, 0, cw / 2])
      out.push(
        gen.line(
          c + dx,
          ground,
          c + dx * 0.6,
          ground + 1.6,
          line(edge, s + 3 + dx, 0.6),
        ),
      );
    for (let f = 1; f < k.floors; f++)
      for (let x = c - cw / 2 + 1.4; x < c + cw / 2 - 1; x += 2.4)
        out.push(
          gen.line(
            n(x),
            n(ground - (f - 1) * FLOOR - 1.2),
            n(x),
            n(ground - (f - 1) * FLOOR - 4.2),
            line(WINDOW, s + 5 + f * 7 + Math.round(x * 3), 0.8),
          ),
        );
  }
  // the corner towers, a little above the roof
  if (k.towers)
    for (const [i, tx] of [-over, w + over - 7].entries()) {
      const s = seed + 90 + i * 7;
      out.push(
        gen.polygon(box(tx, ground, tx + 7, -high - 4), {
          ...blank(s),
          stroke: edge,
          strokeWidth: 0.9,
        }),
        gen.polygon(box(tx, ground, tx + 7, -high - 4), {
          ...skin(s + 1),
          stroke: "none",
        }),
        gen.line(
          tx + 3.5,
          -high - 0.6,
          tx + 3.5,
          -high - 3.4,
          line(WINDOW, s + 2, 1),
        ),
        ...hipped(
          tx - 0.8,
          tx + 7.8,
          -high - 4,
          3,
          2.8,
          winter,
          look,
          s + 3,
          YALI_TILES,
        ),
      );
    }
  // the roof: low, hipped, with wide eaves
  const span = w + eave * 2;
  out.push(
    ...hipped(
      -eave,
      w + eave,
      -high,
      3.3,
      span * 0.2,
      winter,
      look,
      seed + 100,
      k.roof === "lead" ? LEAD : YALI_TILES,
    ),
  );
  for (let c = 0; c < k.chimneys; c++) {
    const cx = n(-eave + span * (k.chimneys === 1 ? 0.5 : 0.32 + c * 0.36));
    out.push(
      gen.rectangle(cx - 0.6, n(-high - 5.3), 1.2, 2.2, {
        ...plain(seed + 110 + c, 0.7),
        stroke: DARK,
      }),
    );
    if (winter)
      out.push(
        ...flatSnow(cx - 0.9, cx + 0.9, -high - 5.3, 0.7, look, seed + 115 + c),
      );
  }
  return { w: span, h: high + 5.3, art: out, dx: eave };
}

/** a stone pine: a leaning trunk, bare most of the way, a flat cloud on top */
export function pine(
  lean: number,
  tall: number,
  seed: number,
  winter: boolean,
  look: Look,
): Building {
  const x = 6;
  const top = x + lean;
  const blobs: [number, number, number, number][] = [
    [top - 3, -tall - 1, 7.5, 3],
    [top + 2.6, -tall - 1.6, 7, 3],
    [top, -tall - 2.9, 6, 2.6],
  ];
  const out: Drawable[] = [
    gen.line(x, 0, top, -tall, { ...line(TRUNK, seed, 1.1), roughness: 0.6 }),
  ];
  for (const [i, [cx, cy, bw, bh]] of blobs.entries())
    out.push(
      gen.ellipse(cx, cy, bw, bh, blank(seed + 1 + i * 3)),
      gen.ellipse(cx, cy, bw, bh, {
        seed: seed + 2 + i * 3,
        roughness: 0.9,
        stroke: PINE_LINE,
        strokeWidth: 0.8,
        fill: PINE,
        fillStyle: "hachure",
        hachureGap: 1.6,
        fillWeight: 0.6,
        hachureAngle: -41 + i * 30,
      }),
    );
  if (winter)
    for (const [i, [cx, cy, bw, bh]] of blobs.entries())
      out.push(
        ...flatSnow(
          cx - bw / 2 + 1,
          cx + bw / 2 - 1,
          cy - bh / 2 + 0.7,
          0.9,
          look,
          seed + 20 + i,
        ),
      );
  return { w: 12 + Math.abs(lean), h: tall + 4.5, art: out };
}

/** a round tree: autumn colours, or bare branches in winter */
export function broadleaf(
  colour: string,
  seed: number,
  winter: boolean,
  look: Look,
): Building {
  const out: Drawable[] = [gen.line(4, 0, 4, -6, line(TRUNK, seed, 1))];
  if (winter) {
    for (const [i, [x1, y1]] of [
      [1, -10.5],
      [4.4, -12],
      [7.2, -10],
      [2.4, -8.4],
      [6, -8],
    ].entries())
      out.push(gen.line(4, -5.6, x1, y1, line(TRUNK, seed + 1 + i, 0.6)));
    out.push(
      gen.line(1, -10.5, 7.2, -10, {
        ...line(look.tint, seed + 8, 0.9),
        strokeLineDash: [1.4, 1.2],
      }),
    );
  } else
    out.push(
      gen.circle(4, -9.4, 7.4, blank(seed + 1)),
      gen.circle(4, -9.4, 7.4, {
        ...wall(colour, seed + 2, 1.3),
        stroke: colour,
        strokeWidth: 0.8,
      }),
    );
  return { w: 8, h: 13, art: out };
}

/**
 * the quay along the whole shore: a line just above the water, piles
 * every few steps going down into it, and its snow in winter. one path for
 * all the piles, so it's cheap.
 */
export function quayside(
  wide: number,
  y: number,
  winter: boolean,
  look: Look,
): Drawable[] {
  const along: [number, number][] = [];
  for (let x = 0; x <= wide; x += 40) along.push([x, y]);
  let piles = "";
  for (let x = 3; x < wide; x += 6)
    piles += `M ${x} ${y} L ${x} ${n(y + 3.4)} `;
  const out: Drawable[] = [
    gen.linearPath(along, { ...line(PENCIL, 640, 1.1), roughness: 0.5 }),
    gen.path(piles, { ...line(PENCIL, 641, 0.55), roughness: 0.4 }),
  ];
  if (winter) out.push(...ledge(0, wide, y, 1.1, look, 642, 1.4));
  return out;
}

/** a wooden pier off the quay, on piles, with its little ticket kiosk */
export function pier(
  x: number,
  y: number,
  seed: number,
  winter: boolean,
  look: Look,
): Drawable[] {
  const out: Drawable[] = [
    gen.rectangle(x, y + 1.4, 14, 1.2, { ...plain(seed, 0.8), stroke: DARK }),
    gen.path(
      `M ${x + 1} ${y + 2.6} L ${x + 1} ${y + 6} M ${x + 7} ${y + 2.6} L ${x + 7} ${y + 6} M ${x + 13} ${y + 2.6} L ${x + 13} ${y + 6}`,
      line(PENCIL, seed + 1, 0.7),
    ),
    gen.rectangle(x + 5, y - 3.2, 7, 4.6, {
      ...plain(seed + 2, 0.8),
      stroke: DARK,
    }),
    gen.line(x + 8.5, y - 2, x + 8.5, y + 0.6, line(WINDOW, seed + 3, 0.8)),
    ...hipped(x + 4.2, x + 12.8, y - 3.2, 2.4, 2.4, winter, look, seed + 4),
  ];
  if (winter)
    out.push(...flatSnow(x - 0.2, x + 14.2, y + 1.4, 0.6, look, seed + 8));
  return out;
}

/** street lamps along a stretch of quay, all in one path */
export function lamps(
  x0: number,
  x1: number,
  y: number,
  seed: number,
): Drawable[] {
  let d = "";
  for (let x = x0; x <= x1; x += 32)
    d += `M ${n(x)} ${y} L ${n(x)} ${n(y - 5.4)} M ${n(x - 0.6)} ${n(y - 5.4)} L ${n(x + 0.6)} ${n(y - 5.4)} L ${n(x + 0.6)} ${n(y - 6.6)} L ${n(x - 0.6)} ${n(y - 6.6)} Z `;
  return [gen.path(d, { ...line(DARK, seed, 0.6), roughness: 0.3 })];
}

/** a red flag on a pole */
export function flag(x: number, y: number, seed: number): Drawable[] {
  return [
    gen.line(x, y, x, y - 7, line(DARK, seed, 0.7)),
    gen.polygon(
      [
        [x, y - 7],
        [x + 3.2, y - 6.4],
        [x, y - 4.9],
      ],
      {
        ...wall("#c8432b", seed + 1, 0.8),
        stroke: "#c8432b",
        strokeWidth: 0.6,
      },
    ),
  ];
}

/** two little dashes on the water under something, for its reflection */
export const glints = (x0: number, x1: number, y: number): string => {
  const m = (x0 + x1) / 2;
  return `M ${n(m - 6)} ${n(y)} L ${n(m - 1)} ${n(y)} M ${n(m + 2)} ${n(y + 1.4)} L ${n(m + 6)} ${n(y + 1.4)} `;
};
