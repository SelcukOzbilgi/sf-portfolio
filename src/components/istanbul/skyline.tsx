import type { Drawable } from "roughjs/bin/core";
import { gen, Paths } from "@/components/sketch";
import type { Pt } from "@/components/winter/draw";
import type { Look } from "@/components/winter/look";
import { n, PENCIL } from "./bridge";
import {
  apartment,
  type Building,
  cypress,
  type Flat,
  galata,
  type House,
  house,
  type Office,
  office,
  type Tower,
  tower,
} from "./buildings";
import {
  broadleaf,
  flag,
  glints,
  lamps,
  pier,
  pine,
  quayside,
  type Yali,
  yali,
} from "./shore";

/*
 * the hills across the water, as the bosphorus shore is drawn
 * from a ferry (see .notes/bogaz-referanslari.md). bottom to top:
 *
 * - the quay, and on it villages of yalıs (the old waterfront mansions),
 *   with a cypress, a boathouse or a garden's worth of gap between them,
 *   a pier and lamps; between the villages a wooded shore
 * - the lower slope: old wooden houses in small clusters, a pocket of
 *   low flats here and there, trees between the clusters
 * - the upper slope: blocks of flats and offices in clusters along the
 *   ridge, with pines in the gaps
 * - behind the ridge, pale: the glass towers of levent and maslak
 * - and the galata tower, once, with only old houses round it
 *
 * every kind of building or tree is drawn once, in <defs>; each one on the
 * hill is a <use> of it, moved, and scaled a little.
 */

const FLATS: Flat[] = [
  {
    w: 22,
    floors: 6,
    wall: "#e2cfa0",
    balconies: "all",
    roof: "flat",
    top: "tank",
    shop: "#b4583a",
  },
  {
    w: 18,
    floors: 7,
    wall: "#dca98a",
    balconies: "middle",
    roof: "flat",
    top: "aerial",
  },
  {
    w: 26,
    floors: 5,
    wall: "#c9c7bd",
    balconies: "sides",
    roof: "tiles",
    shop: "#3d6b5a",
  },
  { w: 20, floors: 8, wall: "#d8b0aa", balconies: "all", roof: "flat" },
  { w: 24, floors: 6, wall: "#e3d58f", balconies: "middle", roof: "tiles" },
  {
    w: 16,
    floors: 6,
    wall: "#aec4a9",
    balconies: "none",
    roof: "flat",
    top: "tank",
  },
  {
    w: 28,
    floors: 7,
    wall: "#e2cfa0",
    balconies: "sides",
    roof: "flat",
    top: "aerial",
    shop: "#2f5d8a",
  },
  { w: 19, floors: 5, wall: "#c4866a", balconies: "all", roof: "tiles" },
  {
    w: 22,
    floors: 8,
    wall: "#b9c6cf",
    balconies: "middle",
    roof: "flat",
    top: "tank",
  },
];

// lower ones, for down among the old houses
const LOW: Flat[] = [
  {
    w: 16,
    floors: 3,
    wall: "#e3d58f",
    balconies: "all",
    roof: "tiles",
    shop: "#b4583a",
  },
  {
    w: 18,
    floors: 4,
    wall: "#dca98a",
    balconies: "middle",
    roof: "flat",
    shop: "#3d6b5a",
  },
  { w: 14, floors: 3, wall: "#c9c7bd", balconies: "none", roof: "tiles" },
];

const OFFICES: Office[] = [
  { w: 26, floors: 8, wall: "#b9c2c9" },
  { w: 22, floors: 10, wall: "#cfc9bb" },
  { w: 30, floors: 7, wall: "#aab7c2" },
];

const TOWERS: Tower[] = [
  { w: 16, h: 62, top: "slant" },
  { w: 14, h: 54, top: "point" },
  { w: 20, h: 48, top: "step" },
  { w: 13, h: 58, top: "round" },
  { w: 18, h: 44, top: "crown" },
  { w: 12, h: 40, top: "point" },
];

const HOUSES: House[] = [
  { w: 15, floors: 2, bays: 1, wall: "#c9a063" }, // ochre
  { w: 13, floors: 3, bays: 1, wall: "#b0603f" }, // old red
  { w: 19, floors: 2, bays: 2, wall: "#d2b98c" }, // cream
  { w: 12, floors: 2, bays: 0, wall: "#8e9ba5" }, // grey blue
  { w: 17, floors: 3, bays: 1, wall: "#d2b98c" },
];

const RED = "#9a3b2c"; // aşı boyası, ox-blood
const RED_EDGE = "#7a2e22";
const WHITE_WALL = "#d8d4cc";
const WHITE_EDGE = "#8a8a8a";

const YALIS: Yali[] = [
  // a long white bar (kıbrıslı)
  {
    w: 64,
    floors: 2,
    wall: WHITE_WALL,
    edge: WHITE_EDGE,
    pale: true,
    roof: "tiles",
    bays: 0,
    arches: 1,
    chimneys: 2,
  },
  // a red timber cube with its cumba (sadullah paşa)
  {
    w: 40,
    floors: 3,
    wall: RED,
    edge: RED_EDGE,
    roof: "tiles",
    bays: 1,
    arches: 2,
    chimneys: 1,
  },
  // pale, a pavilion in the middle (ahmet rasim paşa)
  {
    w: 48,
    floors: 2,
    wall: "#e0d08a",
    roof: "lead",
    bays: 1,
    arches: 0,
    chimneys: 2,
  },
  {
    w: 56,
    floors: 2,
    wall: "#c9a063",
    roof: "tiles",
    bays: 2,
    arches: 1,
    chimneys: 2,
  },
  {
    w: 44,
    floors: 2,
    wall: RED,
    edge: RED_EDGE,
    roof: "lead",
    bays: 0,
    arches: 2,
    chimneys: 1,
  },
  {
    w: 46,
    floors: 2,
    wall: "#a9b8c4",
    roof: "tiles",
    bays: 1,
    arches: 1,
    chimneys: 1,
  },
  {
    w: 42,
    floors: 2,
    wall: WHITE_WALL,
    edge: WHITE_EDGE,
    pale: true,
    roof: "tiles",
    bays: 1,
    arches: 2,
    chimneys: 1,
  },
  {
    w: 50,
    floors: 2,
    wall: "#d9a79a",
    roof: "tiles",
    bays: 0,
    arches: 1,
    chimneys: 2,
  },
];
// the one with the twin corner towers (mabeyinci faik bey): once a tile
const TWIN: Yali = {
  w: 52,
  floors: 2,
  wall: "#d9a79a",
  roof: "tiles",
  bays: 0,
  arches: 1,
  chimneys: 0,
  towers: true,
};
// a boathouse wing, between two yalıs
const WING: Yali = {
  w: 14,
  floors: 1,
  wall: WHITE_WALL,
  edge: WHITE_EDGE,
  pale: true,
  roof: "tiles",
  bays: 0,
  arches: 1,
  chimneys: 0,
};

const AUTUMN = ["#c8432b", "#e0861f", "#a34a1e"];

// the stretches of shore with a village of yalıs on them, where the hill
// is high enough to show wooded slope over their roofs
const VILLAGES: [number, number][] = [
  [70, 330],
  [820, 1140],
  [1500, 1850],
  [2380, 2760],
];
const GALATA = { x: 1250, from: 1170, to: 1350 };

type Kind = { id: string; b: Building };

function kinds(winter: boolean, look: Look) {
  const make = <T,>(
    name: string,
    list: T[],
    draw: (k: T, seed: number, winter: boolean, look: Look) => Building,
  ): Kind[] =>
    list.map((k, i) => ({
      id: `ist-${name}-${i}`,
      b: draw(k, 1000 + name.length * 300 + i * 60, winter, look),
    }));
  return {
    flats: make("flat", FLATS, apartment),
    low: make("low", LOW, apartment),
    offices: make("office", OFFICES, office),
    towers: make("tower", TOWERS, tower),
    houses: make("house", HOUSES, house),
    yalis: make("yali", YALIS, yali),
    twin: { id: "ist-yali-twin", b: yali(TWIN, 3900, winter, look) },
    wing: { id: "ist-yali-wing", b: yali(WING, 3960, winter, look) },
    cypress: { id: "ist-cypress", b: cypress(winter, look) },
    pines: [
      { id: "ist-pine-0", b: pine(1.6, 11, 4100, winter, look) },
      { id: "ist-pine-1", b: pine(-1.2, 9, 4140, winter, look) },
    ],
    leaves: AUTUMN.map((c, i) => ({
      id: `ist-leaf-${i}`,
      b: broadleaf(c, 4200 + i * 20, winter, look),
    })),
    galata: { id: "ist-galata", b: galata(winter, look) },
  };
}

const dice = (seed: number) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

type Piece = { k: Kind; s: number };
type Placed = { id: string; x: number; y: number; s: number; w: number };

const put = (p: Piece, x: number, y: number): Placed => ({
  id: p.k.id,
  x: n(x),
  y: n(y),
  s: n(p.s),
  w: n(p.k.b.w * p.s),
});

export function HillCity({
  wide,
  tall,
  hills,
  winter,
  look,
}: {
  wide: number;
  tall: number;
  hills: (x: number) => number;
  winter: boolean;
  look: Look;
}) {
  const kit = kinds(winter, look);
  const roll = dice(321);
  const any = <T,>(list: T[]) => list[Math.floor(roll() * list.length)];
  const between = (a: number, b: number) => a + roll() * (b - a);
  const ridgeAt = (x: number) => tall - hills(x);
  const quay = tall - 7.5; // the top of the quay wall
  const lower = tall - 19; // where the lower slope's houses stand
  const village = (x: number) =>
    VILLAGES.some(([a, b]) => x >= a - 20 && x <= b + 20);
  const nearGalata = (x0: number, x1: number) =>
    x1 > GALATA.from && x0 < GALATA.to;

  const tree = (): Piece => {
    const r = roll();
    if (r < 0.4) return { k: any(kit.pines), s: between(1.2, 1.5) };
    if (r < 0.75) return { k: kit.cypress, s: between(0.62, 0.85) };
    return { k: any(kit.leaves), s: between(1.1, 1.4) };
  };

  /**
   * a row of clusters along the hill: a few buildings side by side, then
   * a gap with a tree or two in it, then the next few
   */
  const clusters = (
    base: (x: number) => number,
    size: [number, number],
    gap: [number, number],
    pick: (x: number) => Piece,
    skip: (x0: number, x1: number) => boolean,
  ) => {
    const built: Placed[] = [];
    const trees: Placed[] = [];
    let x = 6;
    while (x < wide - 30) {
      const many = Math.round(between(size[0], size[1]));
      for (let i = 0; i < many; i++) {
        const p = pick(x);
        const w = p.k.b.w * p.s;
        if (x + w > wide - 6 || skip(x, x + w)) break;
        built.push(put(p, x, base(x + w / 2)));
        x += w + roll() * 1.2;
      }
      const g = between(gap[0], gap[1]);
      for (const at of roll() < 0.88 ? [0.4] : [0.25, 0.6]) {
        const t = tree();
        const tx = x + g * at;
        if (tx + t.k.b.w * t.s < wide - 4) trees.push(put(t, tx, base(tx) - 1));
      }
      x += g;
    }
    return { built, trees };
  };

  // behind the ridge, pale: the glass towers, a cluster and a smaller one
  const towers: Placed[] = [];
  for (const [from, many] of [
    [380, 6],
    [2040, 3],
  ] as const) {
    let x = from;
    for (let i = 0; i < many; i++) {
      const k = kit.towers[(i * 4 + from) % kit.towers.length];
      const y = ridgeAt(x + k.b.w / 2) + 16;
      const s = Math.min(1.45 + roll() * 0.25, (y - 6) / k.b.h);
      towers.push(put({ k, s }, x, y));
      x += k.b.w * s + 4 + roll() * 10;
    }
  }

  // pines along the crest
  const crest: Placed[] = [];
  for (let x = 40; x < wide - 40; x += between(200, 300))
    crest.push(put({ k: any(kit.pines), s: 1 }, x, ridgeAt(x + 6) + 1));

  // the upper slope: flats and offices, in clusters along the ridge
  const upper = clusters(
    (x) => ridgeAt(x) + 8,
    [3, 6],
    [18, 40],
    () =>
      roll() < 0.25
        ? { k: any(kit.offices), s: between(0.9, 1.05) }
        : { k: any(kit.flats), s: between(0.9, 1.1) },
    (x0, x1) => nearGalata(x0 - 40, x1 + 40),
  );

  // the lower slope: old wooden houses in clusters, a pocket of low flats
  // between the villages, trees between them all
  let pocket = false;
  const low = clusters(
    () => lower,
    [3, 6],
    [14, 30],
    (x) => {
      if (village(x) || nearGalata(x, x + 20))
        return { k: any(kit.houses), s: between(0.95, 1.1) };
      if (roll() < 0.12) pocket = !pocket;
      return pocket
        ? { k: any(kit.low), s: between(0.95, 1.05) }
        : { k: any(kit.houses), s: between(0.95, 1.1) };
    },
    (x0, x1) => x1 > GALATA.x - 4 && x0 < GALATA.x + 24,
  );

  // where the slope is deep, a row half way up it as well: old houses
  // and flats mixed, in smaller clusters, the bare slope showing between
  const halfway = (x: number) => (ridgeAt(x) + 8 + lower) / 2 + 4;
  const deep = (x: number) => lower - ridgeAt(x) > 36;
  const between2 = clusters(
    halfway,
    [2, 4],
    [26, 60],
    () =>
      roll() < 0.5
        ? { k: any(kit.houses), s: between(1, 1.15) }
        : { k: any(kit.flats), s: between(0.85, 1) },
    (x0, x1) => !deep(x0) || !deep(x1) || nearGalata(x0 - 40, x1 + 40),
  );
  const scattered = [
    ...between2.trees.filter((t) => deep(t.x)),
    ...between2.built,
  ];

  // the galata tower, with only old houses round it
  const landmark = put({ k: kit.galata, s: 1.25 }, GALATA.x, lower + 3);

  // down by the water: villages of yalıs, and a wooded shore between
  const front: Placed[] = [];
  const extra: Drawable[] = [];
  let shine = "";
  let twin = false;
  let last = -1;
  for (const [vi, [from, to]] of VILLAGES.entries()) {
    let x = from;
    while (true) {
      let i = Math.floor(roll() * kit.yalis.length);
      if (i === last) i = (i + 1) % kit.yalis.length;
      last = i;
      const useTwin: boolean = !twin && vi === 2;
      const k = useTwin ? kit.twin : kit.yalis[i];
      twin ||= useTwin;
      const p = { k, s: between(0.9, 1.1) };
      const w = k.b.w * p.s;
      if (x + w > to) break;
      front.push(put(p, x, quay));
      shine += glints(x, x + w, tall - 3.2);
      if (vi % 2 === 0 && x === from)
        extra.push(...flag(n(x + w - 6), n(quay - 15 * p.s), 4300 + vi));
      x += w;
      // between two yalıs: a boathouse wing, a cypress, or just a garden
      const r = roll();
      if (r < 0.3) {
        const wing = { k: kit.wing, s: between(0.9, 1.05) };
        front.push(put(wing, x + 1, quay));
        x += wing.k.b.w * wing.s + 2;
      } else if (r < 0.75) {
        const c = { k: kit.cypress, s: between(0.45, 0.6) };
        front.push(put(c, x + 1.5, quay));
        x += 7;
      } else x += between(4, 8);
    }
    extra.push(
      ...pier(n((from + x) / 2 - 7), quay, 4400 + vi * 10, winter, look),
      ...lamps(from + 8, x - 8, quay, 4500 + vi),
    );
  }
  // the wooded shore between the villages: pines, cypresses, now and then
  // a little wooden house
  for (let x = 8; x < wide - 20; ) {
    const v = VILLAGES.find(([a, b]) => x >= a - 6 && x <= b + 6);
    if (v) {
      x = v[1] + 8;
      continue;
    }
    const p =
      roll() < 0.16 ? { k: any(kit.houses), s: between(0.85, 0.95) } : tree();
    const w = p.k.b.w * p.s;
    if (x + w < wide - 6 && !VILLAGES.some(([a]) => x + w > a - 6 && x < a))
      front.push(put(p, x, quay));
    x += w + between(12, 30);
  }

  // snow along the top of the hills
  const snow: Drawable[] = [];
  if (winter) {
    const top: Pt[] = [];
    for (let x = -30; x <= wide + 30; x += 23) top.push([x, n(ridgeAt(x))]);
    const under = top.map(([x, y]) => [x, n(y + 5)] as Pt).reverse();
    snow.push(
      gen.polygon([...top, ...under], {
        seed: 630,
        roughness: 0.6,
        stroke: "none",
        fill: look.tint,
        fillStyle: "hachure",
        hachureGap: 2.6,
        hachureAngle: 62,
        fillWeight: 0.55,
      }),
    );
  }

  const all: Kind[] = [
    ...kit.flats,
    ...kit.low,
    ...kit.offices,
    ...kit.towers,
    ...kit.houses,
    ...kit.yalis,
    kit.twin,
    kit.wing,
    kit.cypress,
    ...kit.pines,
    ...kit.leaves,
    kit.galata,
  ];
  const back = [
    ...towers,
    ...crest,
    ...upper.trees,
    ...upper.built,
    ...scattered,
  ];
  const middle = [...low.trees, ...low.built, landmark];
  const use = (p: Placed, i: number) => (
    <use
      key={i}
      href={`#${p.id}`}
      transform={`translate(${p.x} ${p.y}) scale(${p.s})`}
    />
  );
  return (
    <>
      <defs>
        {all.map((k) => (
          <g
            key={k.id}
            id={k.id}
            transform={k.b.dx ? `translate(${k.b.dx} 0)` : undefined}
          >
            <Paths shapes={k.b.art} />
          </g>
        ))}
      </defs>
      <Paths shapes={snow} />
      {back.map(use)}
      {middle.map((p, i) => use(p, back.length + i))}
      <Paths shapes={quayside(wide, quay, winter, look)} />
      {front.map((p, i) => use(p, back.length + middle.length + i))}
      <Paths
        shapes={[
          ...extra,
          gen.path(shine, {
            seed: 4600,
            roughness: 0.4,
            stroke: PENCIL,
            strokeWidth: 0.6,
          }),
        ]}
      />
    </>
  );
}
