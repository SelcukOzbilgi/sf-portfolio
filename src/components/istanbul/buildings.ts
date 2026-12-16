import type { Drawable } from "roughjs/bin/core";
import { gen } from "@/components/sketch";
import { cap, mound, type Pt } from "@/components/winter/draw";
import type { Look } from "@/components/winter/look";
import { n } from "./bridge";

/*
 * the buildings on the hills across the water, each kind drawn
 * once (skyline.tsx puts them on the hills): blocks of flats with their
 * balconies, offices with bands of glass, the glass towers of levent and
 * maslak, the old wooden houses with a bay (cumba) hung out over the
 * street, cypresses, and the galata tower.
 *
 * each one stands on (0, 0) and is drawn up and to the right of it, so
 * its width is where the next one along the row can start.
 */

export const LINE = "#787878";
export const DARK = "#6e6e6e";
export const WINDOW = "#5a5550";
const WHITE = "#fff";
const TILES = "#b4583a";
const GLASS = "#a7b9ca";
// the towers are far off behind the hill: paler still
const TOWER_GLASS = "#c0ccd8";
const TOWER_LINE = "#aab4bd";
const FRAME = "#93a2b0";
const MULLION = "#d0d8df";
const CYPRESS = "#3d5a45";
const STONE = "#c9b28e";
export const LEAD = "#7d868e";

export type Building = {
  w: number;
  h: number;
  art: Drawable[];
  dx?: number; // drawn this far right of where it is put
};

export const box = (x0: number, y0: number, x1: number, y1: number): Pt[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

const angle = (seed: number) => -41 + (seed % 5) * 20;

/** the page's white, so whatever is behind doesn't show through */
export const blank = (seed: number) => ({
  seed,
  roughness: 0.3,
  stroke: "none",
  fill: WHITE,
  fillStyle: "solid",
});

/** an outline in pencil, hatched in a colour */
export const wall = (colour: string, seed: number, gap = 1.15) => ({
  seed,
  roughness: 0.7,
  stroke: LINE,
  strokeWidth: 0.85,
  fill: colour,
  fillStyle: "hachure",
  hachureGap: gap,
  fillWeight: 0.6,
  hachureAngle: angle(seed),
});

export const line = (colour: string, seed: number, weight: number) => ({
  seed,
  roughness: 0.35,
  stroke: colour,
  strokeWidth: weight,
});

/** white with a pencil edge: railings, boxes on roofs, lanterns */
export const plain = (seed: number, weight = 0.6) => ({
  ...blank(seed),
  stroke: LINE,
  strokeWidth: weight,
  roughness: 0.5,
});

/** snow lying on something flat */
export const flatSnow = (
  x0: number,
  x1: number,
  y: number,
  high: number,
  look: Look,
  seed: number,
): Drawable[] => cap(mound(n(x0), n(x1), n(y), high), n(y), look, seed, false);

/** snow along a sloping line: a white band under a line of ink */
export const slopeSnow = (
  along: Pt[],
  look: Look,
  seed: number,
  thick = 1.3,
): Drawable[] => [
  gen.polygon(
    [...along, ...along.map(([x, y]) => [x, n(y + thick)] as Pt).reverse()],
    blank(seed),
  ),
  gen.linearPath(along, line(look.ink, seed + 1, 0.75)),
];

/** a roof of tiles, hipped, or under snow */
export const hipped = (
  x0: number,
  x1: number,
  y: number,
  rise: number,
  inset: number,
  winter: boolean,
  look: Look,
  seed: number,
  colour = TILES,
): Drawable[] => {
  const roof: Pt[] = [
    [x0, y],
    [x1, y],
    [x1 - inset, y - rise],
    [x0 + inset, y - rise],
  ];
  if (!winter)
    return [
      gen.polygon(roof, { ...wall(colour, seed, 1.1), strokeWidth: 0.8 }),
    ];
  return [
    gen.polygon(roof, {
      ...blank(seed),
      stroke: look.ink,
      strokeWidth: 0.8,
      roughness: 0.6,
    }),
    gen.polygon(roof, {
      seed: seed + 1,
      roughness: 0.6,
      stroke: "none",
      fill: look.tint,
      fillStyle: "hachure",
      hachureGap: 1.8,
      hachureAngle: 62,
      fillWeight: 0.5,
    }),
    // a lip of snow over the eaves
    gen.line(
      x0 - 0.4,
      y + 0.3,
      x1 + 0.4,
      y + 0.3,
      line(look.ink, seed + 2, 0.6),
    ),
  ];
};

/* ----------------------------- flats ---------------------------------- */

export type Flat = {
  w: number;
  floors: number;
  wall: string;
  balconies: "none" | "middle" | "sides" | "all";
  roof: "flat" | "tiles";
  shop?: string; // the awning's colour, if the ground floor is a shop
  top?: "tank" | "aerial";
};

const STOREY = 5;
const GROUND = 5.6;

/** an apartment block (apartman): rows of windows, balconies, a flat roof */
export function apartment(
  k: Flat,
  seed: number,
  winter: boolean,
  look: Look,
): Building {
  const { w } = k;
  const high = GROUND + k.floors * STOREY;
  const out: Drawable[] = [
    gen.polygon(box(0, 0, w, -high), blank(seed)),
    gen.polygon(box(0, 0, w, -high), wall(k.wall, seed + 1)),
  ];
  const cols = Math.max(2, Math.round((w - 2) / 4.4));
  const pitch = (w - 2) / cols;
  const mid = (cols - 1) / 2;
  const spans: [number, number][] =
    k.balconies === "all"
      ? [[0, cols - 1]]
      : k.balconies === "middle"
        ? [[Math.floor(mid), Math.ceil(mid)]]
        : k.balconies === "sides"
          ? [
              [0, 0],
              [cols - 1, cols - 1],
            ]
          : [];
  for (let f = 0; f < k.floors; f++) {
    const y = -GROUND - f * STOREY; // the floor this storey stands on
    for (let c = 0; c < cols; c++) {
      const x = 1 + c * pitch + (pitch - 2) / 2;
      out.push(
        gen.rectangle(
          n(x),
          n(y - 3.9),
          2,
          2.9,
          line(WINDOW, seed + 10 + f * 13 + c, 0.55),
        ),
      );
    }
    for (const [j, [c0, c1]] of spans.entries()) {
      const x0 = n(1 + c0 * pitch - 0.4);
      const x1 = n(1 + (c1 + 1) * pitch + 0.4);
      const s = seed + 40 + f * 7 + j * 3;
      out.push(
        gen.rectangle(x0, n(y - 1.8), n(x1 - x0), 1.8, plain(s)),
        gen.line(x0 - 0.5, n(y), x1 + 0.5, n(y), line(LINE, s + 1, 0.9)),
      );
      if (winter)
        out.push(...flatSnow(x0 - 0.3, x1 + 0.3, y - 1.8, 0.7, look, s + 2));
    }
  }
  // the ground floor: a shop with its awning, or a front door
  if (k.shop)
    out.push(
      gen.rectangle(1, -GROUND + 0.6, w - 2, 3.4, {
        ...line(WINDOW, seed + 5, 0.55),
        fill: "#d9dde0",
        fillStyle: "hachure",
        hachureGap: 1.3,
        fillWeight: 0.4,
      }),
      gen.line(
        0.3,
        -GROUND + 0.4,
        w - 0.3,
        -GROUND + 0.4,
        line(k.shop, seed + 6, 1.5),
      ),
    );
  else
    out.push(
      gen.rectangle(
        n(w / 2 - 1.3),
        -4.2,
        2.6,
        4.2,
        line(WINDOW, seed + 5, 0.55),
      ),
    );
  // the roof
  if (k.roof === "tiles") {
    out.push(...hipped(-1, w + 1, -high, 4, 3, winter, look, seed + 50));
    return { w, h: high + 4, art: out };
  }
  out.push(gen.line(-0.5, -high, w + 0.5, -high, line(LINE, seed + 50, 1.1)));
  if (k.top === "tank") {
    const tx = n(w * 0.22);
    out.push(gen.rectangle(tx, -high - 3, 3.4, 3, plain(seed + 52)));
    if (winter)
      out.push(...flatSnow(tx - 0.3, tx + 3.7, -high - 3, 1, look, seed + 53));
  }
  if (k.top === "aerial") {
    const ax = n(w * 0.7);
    out.push(
      gen.line(ax, -high, ax, -high - 5.5, line(LINE, seed + 54, 0.6)),
      gen.line(
        ax - 1.8,
        -high - 4,
        ax + 1.8,
        -high - 4,
        line(LINE, seed + 55, 0.6),
      ),
    );
  }
  if (winter) out.push(...flatSnow(-0.5, w + 0.5, -high, 1.5, look, seed + 56));
  return { w, h: high + 3, art: out };
}

/* ---------------------------- offices --------------------------------- */

export type Office = { w: number; floors: number; wall: string };

const LEVEL = 4.4;

/** an office block: a band of glass on every floor, plant on the roof */
export function office(
  k: Office,
  seed: number,
  winter: boolean,
  look: Look,
): Building {
  const { w } = k;
  const high = 2 + k.floors * LEVEL;
  const out: Drawable[] = [
    gen.polygon(box(0, 0, w, -high), blank(seed)),
    gen.polygon(box(0, 0, w, -high), wall(k.wall, seed + 1, 1.5)),
  ];
  for (let f = 0; f < k.floors; f++) {
    const y = -2 - f * LEVEL;
    out.push(
      gen.rectangle(1.2, n(y - 3.2), n(w - 2.4), 2.4, {
        seed: seed + 10 + f,
        roughness: 0.4,
        stroke: FRAME,
        strokeWidth: 0.55,
        fill: GLASS,
        fillStyle: "hachure",
        hachureGap: 0.9,
        fillWeight: 0.45,
        hachureAngle: 70,
      }),
    );
  }
  const px = n(w * 0.3);
  const pw = n(w * 0.4);
  out.push(
    gen.rectangle(n(w / 2 - 2.5), -2, 5, 2, line(WINDOW, seed + 4, 0.55)),
    gen.line(-0.4, -high, w + 0.4, -high, line(LINE, seed + 5, 1.1)),
    gen.rectangle(px, -high - 3.2, pw, 3.2, plain(seed + 6)),
  );
  if (winter)
    out.push(
      ...flatSnow(-0.4, w + 0.4, -high, 1.4, look, seed + 7),
      ...flatSnow(px - 0.3, px + pw + 0.3, -high - 3.2, 1.1, look, seed + 8),
    );
  return { w, h: high + 3.2, art: out };
}

/* ----------------------------- towers --------------------------------- */

export type Tower = {
  w: number;
  h: number;
  top: "slant" | "point" | "step" | "round" | "crown";
};

type Outline = {
  body: Pt[];
  slopes: Pt[][]; // sloping roof lines, for the snow
  flats: [number, number, number][]; // flat tops: x0, x1, y
  extra: Drawable[];
};

function outline({ w, h, top }: Tower, seed: number): Outline {
  if (top === "slant") {
    const low = -h + w * 0.45;
    return {
      body: [
        [0, 0],
        [w, 0],
        [w, -h],
        [0, low],
      ],
      slopes: [
        [
          [0, low],
          [w, -h],
        ],
      ],
      flats: [],
      extra: [
        gen.line(w - 1.2, -h, w - 1.2, -h - 9, line(TOWER_LINE, seed, 0.7)),
      ],
    };
  }
  if (top === "point") {
    return {
      body: [
        [0, 0],
        [w, 0],
        [w, -h + 8],
        [w / 2, -h],
        [0, -h + 8],
      ],
      slopes: [
        [
          [0, -h + 8],
          [w / 2, -h],
          [w, -h + 8],
        ],
      ],
      flats: [],
      extra: [gen.line(w / 2, -h, w / 2, -h - 6, line(TOWER_LINE, seed, 0.7))],
    };
  }
  if (top === "step") {
    const s = -h * 0.72;
    const a = n(w * 0.18);
    const b = n(w * 0.82);
    return {
      body: [
        [0, 0],
        [w, 0],
        [w, s],
        [b, s],
        [b, -h],
        [a, -h],
        [a, s],
        [0, s],
      ],
      slopes: [],
      flats: [
        [0, a, s],
        [b, w, s],
        [a, b, -h],
      ],
      extra: [],
    };
  }
  if (top === "round") {
    const r = w / 2;
    const ys = -h + r * 0.8;
    const arc: Pt[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = Math.PI + (Math.PI * i) / 8;
      arc.push([n(r + r * Math.cos(t)), n(ys + 0.8 * r * Math.sin(t))]);
    }
    return {
      body: [[0, 0], [w, 0], ...arc.slice().reverse(), [0, ys]],
      slopes: [arc],
      flats: [],
      extra: [],
    };
  }
  const a = n(w * 0.25);
  const b = n(w * 0.75);
  return {
    body: box(0, 0, w, -h),
    slopes: [],
    flats: [
      [0, w, -h],
      [a, b, -h - 4],
    ],
    extra: [
      gen.rectangle(a, -h - 4, n(b - a), 4, {
        ...plain(seed),
        stroke: TOWER_LINE,
      }),
      gen.line(w / 2, -h - 4, w / 2, -h - 11, line(TOWER_LINE, seed + 1, 0.7)),
    ],
  };
}

/** a glass tower, pale and far off, behind the hill */
export function tower(
  t: Tower,
  seed: number,
  winter: boolean,
  look: Look,
): Building {
  const o = outline(t, seed + 30);
  const out: Drawable[] = [
    gen.polygon(o.body, blank(seed)),
    gen.polygon(o.body, {
      seed: seed + 1,
      roughness: 0.6,
      stroke: TOWER_LINE,
      strokeWidth: 0.8,
      fill: TOWER_GLASS,
      fillStyle: "hachure",
      hachureGap: 2.6,
      fillWeight: 0.45,
      hachureAngle: angle(seed),
    }),
  ];
  // the frame of the glass: a line up every third, a line across every floor or so
  const roofAt = -t.h + Math.max(9, t.w * 0.55);
  for (const x of [t.w / 3, (t.w * 2) / 3])
    out.push(
      gen.line(n(x), -1, n(x), n(roofAt), line(MULLION, seed + 2 + x, 0.45)),
    );
  for (let y = -9; y > roofAt; y -= 9)
    out.push(gen.line(0.6, y, t.w - 0.6, y, line(MULLION, seed + 5 - y, 0.4)));
  out.push(...o.extra);
  if (winter) {
    for (const [i, along] of o.slopes.entries())
      out.push(...slopeSnow(along, look, seed + 60 + i * 3));
    for (const [i, [x0, x1, y]] of o.flats.entries())
      out.push(
        ...flatSnow(x0 - 0.3, x1 + 0.3, y, 1.3, look, seed + 70 + i * 3),
      );
  }
  return { w: t.w, h: t.h + 11, art: out };
}

/* ------------------------- old wooden houses -------------------------- */

export type House = {
  w: number;
  floors: number;
  bays: number; // cumbas on the upper floors
  wall: string;
};

export const FLOOR = 5.2;

/** an old wooden house: windows, a bay or two on brackets, a hipped roof */
export function house(
  k: House,
  seed: number,
  winter: boolean,
  look: Look,
): Building {
  const eave = 1.4;
  const cx = k.w / 2 + eave; // drawn about its middle, standing at cx
  const half = k.w / 2;
  const high = k.floors * FLOOR;
  const out: Drawable[] = [
    gen.polygon(
      box(cx - half - eave, 0, cx + half + eave, -high - 4.2),
      blank(seed),
    ),
    gen.polygon(
      box(cx - half, 0, cx + half, -high),
      wall(k.wall, seed + 1, 1.1),
    ),
  ];
  for (let f = 0; f < k.floors; f++) {
    const y = -f * FLOOR;
    for (let x = cx - half + 2; x < cx + half - 1.4; x += 3.4)
      out.push(
        gen.line(n(x), n(y - 1.3), n(x), n(y - 3.6), {
          ...line(WINDOW, seed + 10 + f * 9 + Math.round(x * 3), 0.6),
          roughness: 0.25,
        }),
      );
  }
  // the bays: hung out over the street on brackets, the height of the
  // upper floors, with windows all along
  const bays =
    k.bays === 2 ? [cx - half / 2, cx + half / 2] : k.bays === 1 ? [cx] : [];
  const bw = k.bays === 2 ? 4.8 : Math.min(7, k.w * 0.5);
  for (const [j, bx] of bays.entries()) {
    const top = -high + 1;
    const bottom = -FLOOR + 0.7;
    const s = seed + 30 + j * 6;
    out.push(
      gen.polygon(box(bx - bw / 2, bottom, bx + bw / 2, top), {
        ...blank(s),
        stroke: "#6f6359",
        strokeWidth: 0.8,
        roughness: 0.6,
      }),
      gen.polygon(box(bx - bw / 2, bottom, bx + bw / 2, top), {
        ...wall(k.wall, s + 1, 0.9),
        stroke: "none",
        fillWeight: 0.7,
      }),
      gen.line(
        n(bx - bw / 2 + 0.9),
        n(bottom - 2),
        n(bx + bw / 2 - 0.9),
        n(bottom - 2),
        {
          ...line(WINDOW, s + 2, 0.55),
          strokeLineDash: [1, 0.9],
        },
      ),
      gen.line(
        bx - bw / 2,
        bottom,
        bx - bw / 2 + 1.6,
        bottom + 1.8,
        line(LINE, s + 3, 0.6),
      ),
      gen.line(
        bx + bw / 2,
        bottom,
        bx + bw / 2 - 1.6,
        bottom + 1.8,
        line(LINE, s + 4, 0.6),
      ),
    );
    if (winter)
      out.push(
        ...flatSnow(
          bx - bw / 2 - 0.4,
          bx + bw / 2 + 0.4,
          top + 0.2,
          1,
          look,
          s + 5,
        ),
      );
  }
  out.push(
    ...hipped(
      cx - half - eave,
      cx + half + eave,
      -high,
      4.2,
      2.6,
      winter,
      look,
      seed + 40,
    ),
  );
  return { w: k.w + eave * 2, h: high + 4.2, art: out };
}

/* ------------------------- cypress, galata ---------------------------- */

/** a cypress: a tall dark flame */
export function cypress(winter: boolean, look: Look): Building {
  const out: Drawable[] = [
    gen.path("M 3 -28 C 7 -18 7.2 -6 4.4 0 L 1.6 0 C -1.2 -6 -1 -18 3 -28 Z", {
      ...wall(CYPRESS, 610, 1.1),
      stroke: CYPRESS,
      strokeWidth: 0.8,
    }),
  ];
  if (winter)
    out.push(
      gen.path(
        "M 3 -28.4 C 4.4 -24.5 5.1 -22 5.3 -20.4 L 0.7 -20.4 C 0.9 -22 1.6 -24.5 3 -28.4 Z",
        {
          ...blank(611),
          stroke: look.ink,
          strokeWidth: 0.7,
          roughness: 0.5,
        },
      ),
    );
  return { w: 6, h: 28, art: out };
}

/**
 * the galata tower: a round stone tower, a band of arched windows at the
 * top with the gallery round it, and its pointed lead cap
 */
export function galata(winter: boolean, look: Look): Building {
  const out: Drawable[] = [];
  const body = box(1, -3, 15, -38);
  out.push(
    gen.polygon(box(0, 0, 16, -3), {
      ...blank(800),
      stroke: DARK,
      strokeWidth: 0.9,
    }),
    gen.polygon(body, blank(801)),
    gen.polygon(body, {
      ...wall(STONE, 802, 1.3),
      stroke: DARK,
      strokeWidth: 1,
    }),
    // it is round: a line down each side, in from the edge
    gen.line(3.2, -3, 3.2, -38, line(LINE, 803, 0.45)),
    gen.line(12.8, -3, 12.8, -38, line(LINE, 804, 0.45)),
    gen.line(1, -31, 15, -31, line(DARK, 805, 0.7)),
  );
  for (const [i, y] of [-11, -19, -27].entries())
    out.push(gen.line(8, y, 8, y - 3, line(WINDOW, 806 + i, 0.9)));
  // the windows at the top, under the gallery
  out.push(
    gen.polygon(box(1.4, -38, 14.6, -45), {
      ...blank(810),
      stroke: DARK,
      strokeWidth: 0.9,
    }),
  );
  for (const [i, x] of [2.6, 5.9, 9.2, 12.5].entries())
    out.push(
      gen.path(
        `M ${x - 1} -38.8 L ${x - 1} -42 Q ${x} -43.6 ${x + 1} -42 L ${x + 1} -38.8`,
        {
          ...line(WINDOW, 811 + i, 0.6),
          roughness: 0.3,
        },
      ),
    );
  // the gallery round it
  out.push(
    gen.rectangle(-1.6, -39.8, 19.2, 1.8, { ...plain(820, 0.8), stroke: DARK }),
    gen.line(-2, -38, 18, -38, line(DARK, 821, 1)),
  );
  // the cap, and its finial
  const cone: Pt[] = [
    [0.6, -45],
    [15.4, -45],
    [8, -63],
  ];
  out.push(
    winter
      ? gen.polygon(cone, {
          ...blank(830),
          stroke: look.ink,
          strokeWidth: 0.9,
          roughness: 0.6,
        })
      : gen.polygon(cone, {
          ...wall(LEAD, 830, 1.1),
          stroke: DARK,
          strokeWidth: 0.9,
        }),
    gen.line(8, -63, 8, -67, line(DARK, 831, 0.8)),
    gen.circle(8, -67.6, 1.3, line(DARK, 832, 0.7)),
  );
  if (winter)
    out.push(
      gen.polygon(cone, {
        seed: 833,
        roughness: 0.6,
        stroke: "none",
        fill: look.tint,
        fillStyle: "hachure",
        hachureGap: 1.8,
        hachureAngle: 62,
        fillWeight: 0.5,
      }),
      ...flatSnow(-1.9, 17.9, -39.8, 1.1, look, 834),
      ...flatSnow(-0.3, 16.3, -3, 1.2, look, 835),
    );
  return { w: 16, h: 68, art: out };
}
