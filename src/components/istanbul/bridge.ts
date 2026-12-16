import type { Drawable } from "roughjs/bin/core";
import { gen } from "@/components/sketch";
import { cap, mound, type Pt } from "@/components/winter/draw";
import type { Look } from "@/components/winter/look";

/*
 * the first bosphorus bridge (1973; since 2016 the 15 temmuz şehitler
 * köprüsü), in place of the golden gate. drawn from its geometry, not from
 * a photo: a steel suspension bridge with slim, straight towers (two legs
 * joined by plain cross-beams, nothing stepped or art deco), a thin box
 * girder for a road (no truss under it), and hangers that lean, alternately
 * one way and the other, in a zigzag from the cable down to the road. it is
 * painted a light grey, so it is drawn in the page's pencil.
 *
 * same frame as the old bridge (tall 142, road 37 up, 860 tower to tower)
 * so the cat, the hurdles and the snow loop run on it unchanged.
 */

export const PENCIL = "#9c9c9c";
const STEEL = "#7d8288"; // a shade darker, for the road and the cable

export const n = (v: number) => Math.round(v * 100) / 100;

export const hatch = (colour: string, seed: number, gap = 2.2) => ({
  seed,
  roughness: 0.9,
  strokeWidth: 1.1,
  stroke: colour,
  fill: colour,
  fillStyle: "hachure",
  hachureGap: gap,
  fillWeight: 0.7,
  hachureAngle: -41 + (seed % 5) * 20,
});

export const pen = (colour: string, seed: number, weight = 1.2) => ({
  seed,
  roughness: 0.9,
  stroke: colour,
  strokeWidth: weight,
});

/** the frame every strip is drawn in, as scenes.tsx works it out */
export type Frame = {
  floor: number; // the road
  sea: number;
  span: number; // tower to tower
  mid: number;
};

/** what the snow needs to know to lie on it */
export type BosphorusShape = Frame & {
  top: number; // where the cable sits on the tower
  cable: (x: number) => number;
  legs: number[]; // the middle of each leg at the top
  beams: [number, number, number][]; // cross-beams above the road: y, x0, x1
  foot: [number, number, number]; // the plinth it stands on: x0, x1, y
};

export function bosphorus(f: Frame): {
  art: Drawable[];
  shape: BosphorusShape;
} {
  const { floor, sea, span, mid } = f;
  const head = 27; // the top of the legs: 165 m of tower against 64 m of
  // clearance, drawn a little taller
  const top = head - 1; // where the cable sits on its saddles
  const low = floor - 4; // the cable comes close to the road mid-span
  const cable = (x: number) =>
    low - (low - top) * (Math.min(x, span - x) / mid) ** 2;
  const base = sea - 6;
  // the legs lean in a touch as they climb: their middles, at height y
  const apart = (y: number) => 7.6 + 2.6 * ((y - head) / (base - head));

  const art: Drawable[] = [];

  // the legs, down past the road to the plinth
  for (const side of [-1, 1]) {
    const at = (y: number, w: number) => n(mid + side * (apart(y) + w));
    art.push(
      gen.polygon(
        [
          [at(base, -2.2), base],
          [at(base, 2.2), base],
          [at(head, 1.7), head],
          [at(head, -1.7), head],
        ],
        { ...hatch(PENCIL, 20 + side, 1.25), strokeWidth: 1 },
      ),
      // the saddle the cable runs over
      gen.rectangle(
        n(mid + side * apart(head) - 2.4),
        head - 2.4,
        4.8,
        2.4,
        pen(STEEL, 24 + side, 1),
      ),
    );
  }
  // plain cross-beams: one at the top, one half way up, one under the road
  const beams: [number, number][] = [
    [head + 5, 4.2],
    [floor - 46, 3.6],
    [floor + 5.6, 3.2],
  ];
  const shapeBeams: [number, number, number][] = [];
  for (const [i, [y, h]] of beams.entries()) {
    const reach = apart(y) + 1.6;
    art.push(
      gen.rectangle(
        n(mid - reach),
        y,
        n(reach * 2),
        h,
        hatch(PENCIL, 40 + i, 1.5),
      ),
    );
    if (y < floor) shapeBeams.push([y, n(mid - reach), n(mid + reach)]);
  }

  // the road: a slim box girder, two lines and a hairline for its edge
  art.push(
    gen.line(-12, floor + 1, span + 12, floor + 1, pen(STEEL, 1, 1.7)),
    gen.line(-12, floor + 4.4, span + 12, floor + 4.4, pen(STEEL, 2, 1.1)),
    gen.line(-12, floor + 2.7, span + 12, floor + 2.7, {
      ...pen(PENCIL, 3, 0.45),
      roughness: 0.3,
    }),
  );

  // the cable swings down from the tower to the middle of each span
  for (const [from, to] of [
    [0, mid],
    [mid, span],
  ]) {
    const along: Pt[] = [];
    for (let x = from; x <= to + 0.1; x += mid / 20)
      along.push([n(x), n(cable(x))]);
    art.push(
      gen.curve(along, { ...pen(STEEL, from + 5, 1.6), roughness: 0.5 }),
    );
  }

  // the hangers: leaning, in a zigzag, cable to road to cable. a point every
  // 10 (even ones on the cable, odd ones on the road), so 860 holds whole
  // vees and one copy runs on into the next
  const step = 10;
  const point = (k: number): Pt => {
    const x = k * step;
    return k % 2 === 0 ? [x, n(cable(x))] : [x, floor + 1];
  };
  for (let k = 0; k < span / step; k++) {
    const [x0, y0] = point(k);
    const [x1, y1] = point(k + 1);
    if (Math.abs(x0 - mid) < 12 || Math.abs(x1 - mid) < 12) continue;
    art.push(
      gen.line(x0, y0, x1, y1, {
        ...pen(PENCIL, 100 + k, 0.55),
        roughness: 0.3,
      }),
    );
  }

  // the plinth it stands on at the water's edge
  const foot: [number, number, number] = [mid - 17, mid + 17, base];
  art.push(
    gen.rectangle(mid - 17, base, 34, sea + 1 - base, hatch(PENCIL, 60, 2.4)),
  );

  return {
    art,
    shape: {
      ...f,
      top,
      cable,
      legs: [n(mid - apart(head)), n(mid + apart(head))],
      beams: shapeBeams,
      foot,
    },
  };
}

/** a strip of snow along something flat and long, the same at both ends */
export const ledge = (
  x0: number,
  x1: number,
  y: number,
  depth: number,
  look: Look,
  seed: number,
  most = 2.8,
): Drawable[] => {
  let s = seed;
  const wobble = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  const top: Pt[] = [];
  const first = wobble();
  for (let x = x0; x <= x1 + 0.01; x += 10) {
    const r = x === x0 || x + 10 > x1 + 0.01 ? first : wobble();
    top.push([n(x), n(y - Math.min(most, depth * (1.05 + 0.7 * r)))]);
  }
  return cap(top, y, look, seed + 10);
};

/** the snow lying on it: the road, the leg tops, the beams, cable and plinth */
export function bosphorusSnow(
  b: BosphorusShape,
  depth: number,
  look: Look,
  seed: number,
): Drawable[] {
  const out: Drawable[] = [
    // low on the road, so her hooves still show
    ...ledge(0, b.span, b.floor + 0.4, depth, look, seed),
  ];
  for (const [i, x] of b.legs.entries()) {
    const y = b.top - 1.4; // the top of the saddle
    out.push(
      ...cap(mound(x - 3, x + 3, y, 2.6 * depth), y, look, seed + 20 + i),
    );
  }
  for (const [i, [y, x0, x1]] of b.beams.entries()) {
    out.push(
      ...cap(
        mound(x0 - 0.6, x1 + 0.6, y + 0.4, 1.7 * depth),
        y + 0.4,
        look,
        seed + 30 + i,
        false,
      ),
    );
  }
  const [f0, f1, fy] = b.foot;
  out.push(
    ...cap(
      mound(f0 - 1, f1 + 1, fy + 0.4, 3 * depth),
      fy + 0.4,
      look,
      seed + 50,
    ),
  );
  // snow riding on the cable: the page's white under a dashed pencil line,
  // so it reads against the grey cable
  const lift = 0.9 + 0.55 * depth;
  for (const [from, to] of [
    [0, b.mid],
    [b.mid, b.span],
  ]) {
    const along: Pt[] = [];
    for (let x = from; x <= to + 0.1; x += b.mid / 20)
      along.push([n(x), n(b.cable(x) - lift)]);
    out.push(
      gen.curve(along, {
        seed: seed + 60 + from,
        roughness: 0.5,
        stroke: "#fff",
        strokeWidth: 1.4 + 0.5 * depth,
      }),
      gen.curve(along, {
        seed: seed + 61 + from,
        roughness: 0.6,
        stroke: look.ink,
        strokeWidth: 0.6 + 0.35 * depth,
        strokeLineDash: [5, 3.5],
      }),
    );
  }
  return out;
}
