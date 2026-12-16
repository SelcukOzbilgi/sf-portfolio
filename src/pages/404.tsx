import Head from "next/head";
import NextLink from "next/link";
import { useEffect, useRef } from "react";
import type { Drawable } from "roughjs/bin/core";
import { hatch, n, PENCIL, pen } from "@/components/istanbul/bridge";
import { SittingCat } from "@/components/istanbul/cat";
import { Bosphorus } from "@/components/istanbul/icon";
import { LOOK, TextureFilters } from "@/components/options";
import { gen, Paths } from "@/components/sketch";
import { SITE_TITLE } from "@/utils/site";

/*
 * the page for an address that isn't one: the front page's own heading,
 * about you this time, and the bridge as far as it was built, with the
 * cat sitting where the road gives out.
 */

const home = (label: string) => (
  <NextLink className="lnk" href="/">
    <span className="lnk-t">
      <span>{label}</span>
    </span>
  </NextLink>
);

const STEEL = "#7d8288"; // the road and the cable, as on the front page
const BLUE = "#1f4fff";

// the drawing is this big; the css scales it by its height (see .lost-road)
const WIDE = 520;
const TALL = 142;

/* one tower of the bosphorus bridge, the span reaching out from it, and
   then no more: the same bridge as the front page (see istanbul/bridge.ts),
   unfinished */
function broken(): Drawable[] {
  const floor = TALL - 37; // the roadway
  const sea = TALL - 5;
  const head = 27; // the top of the legs
  const top = head - 1; // where the cable sits on its saddles
  const low = floor - 4;
  const base = sea - 6;
  const tower = 150;
  const mid = 430; // tower to the middle of a whole span
  const end = 372; // where the road gives out
  const parted = 264; // where the cable did, well short of her
  const cable = (x: number) =>
    low - (low - top) * ((mid - Math.abs(x - tower)) / mid) ** 2;
  // the legs lean in a touch as they climb: their middles, at height y
  const apart = (y: number) => 7.6 + 2.6 * ((y - head) / (base - head));
  const steel = (seed: number, weight = 1.2) => pen(STEEL, seed, weight);

  // the road: a slim box girder, and the last of it hanging off the end
  const built: Drawable[] = [
    gen.line(-30, floor + 1, end, floor + 1, steel(1, 1.7)),
    gen.line(-30, floor + 4.4, end - 7, floor + 4.4, steel(2, 1.1)),
    gen.line(-30, floor + 2.7, end - 4, floor + 2.7, {
      ...pen(PENCIL, 3, 0.45),
      roughness: 0.3,
    }),
    gen.line(end, floor + 1, end + 12, floor + 8, steel(4, 1.5)),
    gen.line(end - 7, floor + 4.4, end - 1, floor + 15, steel(5, 1)),
    gen.line(end + 8, floor + 12, end + 11, floor + 20, steel(6, 0.9)),
  ];

  // the tower: two leaning legs down past the road, saddles on top
  for (const side of [-1, 1]) {
    const at = (y: number, w: number) => n(tower + side * (apart(y) + w));
    built.push(
      gen.polygon(
        [
          [at(base, -2.2), base],
          [at(base, 2.2), base],
          [at(head, 1.7), head],
          [at(head, -1.7), head],
        ],
        { ...hatch(PENCIL, 20 + side, 1.25), strokeWidth: 1 },
      ),
      gen.rectangle(
        n(tower + side * apart(head) - 2.4),
        head - 2.4,
        4.8,
        2.4,
        steel(24 + side, 1),
      ),
    );
  }
  // plain cross-beams: at the top, half way up, under the road
  for (const [i, [y, h]] of [
    [head + 5, 4.2],
    [floor - 46, 3.6],
    [floor + 5.6, 3.2],
  ].entries()) {
    const reach = apart(y) + 1.6;
    built.push(
      gen.rectangle(
        n(tower - reach),
        y,
        n(reach * 2),
        h,
        hatch(PENCIL, 40 + i, 1.5),
      ),
    );
  }
  // the plinth at the water's edge
  built.push(
    gen.rectangle(tower - 17, base, 34, sea + 1 - base, hatch(PENCIL, 60, 2.4)),
  );

  // the cable: whole on the near side, and on the far side as far as it got
  for (const [from, to] of [
    [-30, tower],
    [tower, parted],
  ]) {
    const along: [number, number][] = [];
    for (let x = from; x <= to + 0.1; x += (to - from) / 14)
      along.push([n(x), n(cable(x))]);
    built.push(gen.curve(along, { ...steel(from + 105, 1.6), roughness: 0.5 }));
  }
  // where it parted: a few strands, and the rest hanging behind her
  const snap = cable(parted);
  built.push(
    gen.curve(
      [
        [parted, n(snap)],
        [parted + 5, n(snap + 8)],
        [parted + 3, n(snap + 19)],
      ],
      steel(70, 1.3),
    ),
    gen.line(parted, n(snap), parted + 9, n(snap + 1), steel(71, 0.8)),
    gen.line(parted, n(snap), parted + 6, n(snap + 5), steel(72, 0.8)),
  );

  // the hangers leaning in a zigzag, cable to road to cable, as far as the
  // cable goes
  const point = (k: number): [number, number] => {
    const x = k * 10;
    return k % 2 === 0 ? [x, n(cable(x))] : [x, floor + 1];
  };
  for (let k = -2; k * 10 < parted - 10; k++) {
    const [x0, y0] = point(k);
    const [x1, y1] = point(k + 1);
    if (Math.abs(x0 - tower) < 12 || Math.abs(x1 - tower) < 12) continue;
    built.push(
      gen.line(x0, y0, x1, y1, {
        ...pen(PENCIL, 100 + k, 0.55),
        roughness: 0.3,
      }),
    );
  }

  // the water
  for (const [i, x] of [20, 92, 196, 262, 318, 396, 452, 498].entries()) {
    const y = sea - 1 + (i % 3) * 2;
    built.push(
      gen.curve(
        [
          [x, y],
          [x + 5, y - 1.6],
          [x + 10, y],
          [x + 15, y - 1.6],
          [x + 20, y],
        ],
        pen(BLUE, 80 + i, 1),
      ),
    );
  }
  return built;
}

/* the front page's own heading, about you this time */
function Lost() {
  return (
    <>
      <div className="v2-column">
        <header className="head">
          <h1>
            <span className="tx">Hey, you're </span>
            <span className="name" data-inert="">
              <span className="tx">lost.</span>
              <span
                className="name-box"
                data-size="404 × 404"
                aria-hidden="true"
              >
                <i />
                <i />
                <i />
                <i />
              </span>
            </span>
          </h1>
          <p className="where">
            <Bosphorus seed={43} />
            <span className="tx">Nowhere </span>
            <span className="coords">
              <span>← 0.0000 →</span>
              <span>→ 0.0000 ←</span>
            </span>
            <span className="tx">in particular</span>
          </p>
        </header>
        <div className="rest">
          <p className="tx">
            The road stops here. She'd rather not jump this one, so it's back{" "}
            {home("the way you came")}.
          </p>
        </div>
      </div>
      <div className="lost-road" aria-hidden="true">
        <svg viewBox={`0 0 ${WIDE} ${TALL}`} aria-hidden="true">
          <Paths shapes={broken()} />
        </svg>
        <SittingCat className="lost-cat" />
      </div>
    </>
  );
}

export default function NotFound() {
  const ref = useRef<HTMLDivElement>(null);
  // each link's line says how long it is, as on the front page
  useEffect(() => {
    const measure = () => {
      for (const el of ref.current?.querySelectorAll<HTMLElement>(".lnk-t") ??
        []) {
        el.dataset.w = String(Math.round(el.getBoundingClientRect().width));
      }
    };
    measure();
    document.fonts.ready.then(measure);
    // and again as the window changes, as everywhere else
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  return (
    <div
      ref={ref}
      className="v2 lost"
      data-stage="settled"
      data-marks="guide"
      style={LOOK}
    >
      <Head>
        <title>{`404 — ${SITE_TITLE}`}</title>
        <meta name="robots" content="noindex" />
      </Head>
      <Lost />
      <TextureFilters />
    </div>
  );
}
