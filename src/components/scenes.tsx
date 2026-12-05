import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import type { Drawable } from "roughjs/bin/core";
import { bosphorus, bosphorusSnow } from "@/components/istanbul/bridge";
import {
  Cat,
  POSE,
  POSES,
  puff,
  RUN,
  SNOW_AT,
  STRIDE,
} from "@/components/istanbul/cat";
import {
  ferryGulls,
  gull,
  gullPose,
  kayik,
  kizKulesi,
  kizSnow,
  ortakoy,
  ortakoySnow,
  quay,
  smoke,
  vapur,
  vapurSnow,
} from "@/components/istanbul/city";
import { HillCity } from "@/components/istanbul/skyline";
import { gen, Paths } from "@/components/sketch";
import { snowman } from "@/components/winter/draw";
import { type Look, WINTER } from "@/components/winter/look";
import { type Season, useSeason } from "@/components/winter/season";
import {
  FlakeDefs,
  LAND_EVENT,
  LEAP_EVENT,
  Snowfall,
  useWinter,
} from "@/components/winter/snowfall";

/*
 * somewhere for the cat to run, along the bottom of the window: a ginger
 * istanbul street cat (see components/istanbul/cat.tsx) running on the spot
 * along the quay while the scene goes by behind her, far things slowly and
 * the ground at exactly the pace of her legs, which is how she can run for
 * ever without getting anywhere.
 *
 * the scene is the bosphorus in autumn: a few strips, each repeating end to
 * end, leaves coming down, and pumpkins on the quay for her to jump (the
 * space bar, or a tap on a touch screen). from december to february it is
 * winter instead: snow coming down and piling up on the bridge, snow on her
 * back, and snowmen in the way (see components/winter).
 *
 * drawn in the browser only: how much of it there is depends on the window.
 */

// STRIDE (in cat.tsx) is the ground covered in one stride, in widths of her
// box; with PACE strides a second the road goes by as fast as it did for the
// horse (2.7 lengths a second), only in quicker, shorter bounds
const PACE = 2.7 / STRIDE;
const LAND_HOLD = 90; // ms she stays in the landing crouch before running on

const BLUE = "#1f4fff";
const ORANGE = "#c8432b";
const YELLOW = "#fdb515";
const PENCIL = "#9c9c9c";
const GREEN = "#2f8f5b";
const AUTUMN = [ORANGE, YELLOW, "#a34a1e", "#e0861f"];

const WAVE = Math.PI * 2;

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

const n = (v: number) => Math.round(v * 100) / 100;

// scribbled in with colour, the way the flowers are
const hatch = (colour: string, seed: number, gap = 2.2) => ({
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

const pen = (colour: string, seed: number, weight = 1.2) => ({
  seed,
  roughness: 0.9,
  stroke: colour,
  strokeWidth: weight,
});

/** one stroke along the top of some hills, a little past both ends */
const ridge = (
  wide: number,
  tall: number,
  at: (x: number) => number,
  colour: string,
  seed: number,
) => {
  const top: [number, number][] = [];
  for (let x = -30; x <= wide + 30; x += 46) top.push([x, n(tall - at(x))]);
  return gen.curve(top, pen(colour, seed, 1.3));
};

type Strip = {
  wide: number; // the drawing repeats every this far
  drift: number; // how fast it goes by, as a share of the ground's speed
  art: React.ReactNode;
  stage?: number; // winter: one of the layers of a pile of snow growing
};

type Built = {
  tall: number; // every strip is drawn in a box this tall
  ground: number; // how far up from the bottom she runs
  strips: Strip[];
};

const BUILD: {
  bridge: (season: Season, look: Look) => Built;
} = {
  bridge(season, look) {
    const winter = season === "winter";
    const tall = 142;
    const ground = 37; // the roadway is a long way above the water
    const floor = tall - ground;
    const sea = tall - 5;
    const span = 860; // tower to tower
    const mid = span / 2;
    // the bosphorus bridge (see components/istanbul)
    const bridge = bosphorus({ floor, sea, span, mid });
    // the landmarks go by on a strip of their own, tied to the towers but
    // four spans long, so only one of each is ever on screen
    const land = span * 4;
    const cami = mid + 46; // the ortaköy mosque, in front of a tower
    const kiz = mid + 1566; // kız kulesi, out in the water half a lap from the mosque
    const bay = 3000; // the ferries' water, long enough not to look cloned
    const far = 3200; // the hills, long enough for a whole town
    const gulls = [
      gull(120, 32, 4, 601),
      gullPose(138, 25, 3, "glide", 602),
      gull(1250, 20, 4, 604),
      gullPose(1275, 29, 3, "down", 605),
      gull(2600, 24, 3.2, 607),
    ];

    const roll = dice(41);
    const water: Drawable[] = [];
    for (let x = 20; x < 600; x += 34 + roll() * 50) {
      const y = sea - 2 + roll() * 6;
      water.push(
        gen.curve(
          [
            [n(x), n(y)],
            [n(x + 5), n(y - 1.6)],
            [n(x + 10), n(y)],
            [n(x + 15), n(y - 1.6)],
            [n(x + 20), n(y)],
          ],
          pen(BLUE, Math.round(x), 1),
        ),
      );
    }
    // the hills across the water, for the town on them
    const hills = (x: number) =>
      50 +
      13 * Math.sin((WAVE * x) / 800 + 1) +
      7 * Math.sin((WAVE * x) / (1600 / 3) + 2.2);
    // winter: the snow lying on the bridge is a strip of its own going by
    // with it, one per layer when it piles up (each fades in on its own)
    const layers = (
      wide: number,
      draw: (depth: number, i: number) => Drawable[],
    ): Strip[] =>
      winter
        ? look.depths.map((depth, i) => ({
            wide,
            drift: 1,
            stage: i + 1,
            art: <Paths shapes={draw(depth, i)} />,
          }))
        : [];
    const landmarks: Strip[] = [
      {
        wide: land,
        drift: 1,
        art: (
          <>
            <Paths
              shapes={[
                ...quay(mid + 16, mid + 126, sea - 3, sea),
                ...ortakoy(cami, sea - 3),
              ]}
            />
            {/* alone on its islet, out in the water */}
            <Paths
              shapes={[
                ...kizKulesi(kiz, sea),
                ...(winter ? kizSnow(kiz, sea, look) : []),
              ]}
            />
          </>
        ),
      },
      ...layers(land, (depth, i) =>
        ortakoySnow(
          cami,
          sea - 3,
          mid + 16,
          mid + 126,
          depth,
          look,
          1300 + i * 20,
        ),
      ),
    ];
    return {
      tall,
      ground,
      strips: [
        {
          // the hills across the water
          wide: far,
          drift: 0.03,
          art: (
            <>
              <Paths shapes={[ridge(far, tall, hills, PENCIL, 3)]} />
              <HillCity
                wide={far}
                tall={tall}
                hills={hills}
                winter={winter}
                look={look}
              />
            </>
          ),
        },
        {
          wide: bay,
          drift: 0.1,
          art: (
            <Paths
              shapes={[
                ...smoke(700, sea, 70),
                ...vapur(700, sea, 70),
                ...(winter ? vapurSnow(700, sea, look) : []),
                ...ferryGulls(700, sea, 610),
                ...smoke(1900, sea, 80),
                ...vapur(1900, sea, 80),
                ...(winter ? vapurSnow(1900, sea, look) : []),
                ...ferryGulls(1900, sea, 620),
                ...kayik(320, sea, "kayik", 630),
                ...kayik(1330, sea, "sandal", 640),
                ...kayik(2560, sea, "kayik", 650),
                ...gulls,
              ]}
            />
          ),
        },
        { wide: 600, drift: 0.3, art: <Paths shapes={water} /> },
        { wide: span, drift: 1, art: <Paths shapes={bridge.art} /> },
        ...layers(span, (depth, i) =>
          bosphorusSnow(bridge.shape, depth, look, 800 + i * 100),
        ),
        // in front of the bridge, and of the snow on it
        ...landmarks,
      ],
    };
  },
};

/* a leaf: two curves to a point, a rib down the middle, scribbled in */
const leaf = (colour: string, seed: number): Drawable[] => [
  gen.path("M12 2 C 20 7 20 16 12 21 C 4 16 4 7 12 2 Z", {
    ...hatch(colour, seed, 2.3),
    strokeWidth: 1.2,
  }),
  gen.line(12, 4, 12, 23.5, pen(colour, seed + 1, 1.1)),
];

/** leaves coming down through the scene, blown back the way she came */
function Leaves({ count }: { count: number }) {
  const roll = dice(19);
  return (
    <div className="leaves">
      {Array.from({ length: count }, (_, i) => {
        const fall = 5 + roll() * 5; // seconds down
        return (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed handful
            key={i}
            className="leaf"
            style={
              {
                "--x": `${n(roll() * 118 - 4)}%`,
                "--s": `${n(9 + roll() * 6)}px`,
                "--d": `${n(fall)}s`,
                "--delay": `${n(-roll() * fall)}s`,
                "--w": `${n(1.1 + roll() * 1.6)}s`,
                "--blow": `${Math.round(-240 * (0.5 + roll()))}px`,
              } as React.CSSProperties
            }
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <Paths shapes={leaf(AUTUMN[i % AUTUMN.length], 200 + i)} />
            </svg>
          </span>
        );
      })}
    </div>
  );
}

const HURDLES = 4; // how many can be on the road at once

// something in the road to jump
const PUMPKIN: Drawable[] = [
  gen.ellipse(8, 9, 14, 9.5, { ...hatch(ORANGE, 311, 1.5), strokeWidth: 1.2 }),
  gen.ellipse(8, 9, 6, 9.5, pen(ORANGE, 312, 0.9)),
  gen.line(8, 4.4, 9.2, 1.4, pen(GREEN, 313, 1.5)),
];

export function Scene({ show }: { show: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const runnerRef = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState(0);
  const season = useSeason();
  const winter = season === "winter";
  const built = useMemo(() => BUILD.bridge(season, WINTER), [season]);
  const hurdle = useMemo(() => (winter ? snowman(WINTER) : PUMPKIN), [winter]);
  useWinter(ref, winter);

  useEffect(() => {
    const scene = ref.current;
    if (!scene) return;
    const watch = new ResizeObserver(() => setWidth(scene.clientWidth));
    watch.observe(scene);
    return () => watch.disconnect();
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: built: a new season or look draws other strips, which the loop must pick up
  useEffect(() => {
    const scene = ref.current;
    const runner = runnerRef.current;
    const cat = runner?.querySelector<SVGSVGElement>(".cat");
    const pose = cat?.querySelector<SVGUseElement>(".cat-pose");
    if (!show || !width || !scene || !runner || !cat || !pose) return;
    const snow = cat.querySelector<SVGGElement>(".cat-snow-at");

    // one picture at a time: the <use> points at another of her drawings,
    // and the snow on her back moves to where her back is in it
    let shown = -1;
    const frame = (k: number) => {
      // always one of her pictures, whatever the sums say
      const i = Math.min(POSES - 1, Math.max(0, Math.floor(k) || 0));
      if (i === shown) return;
      shown = i;
      pose.setAttribute("href", `#cat-${i}`);
      snow?.setAttribute("transform", SNOW_AT[i]);
    };
    runner.style.scale = "";
    runner.style.rotate = "";
    const wide = cat.getBoundingClientRect().width;
    const mark = Math.max(14, width * 0.3 - wide / 2); // where she runs
    runner.dataset.here = "";

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // no running: she sits on the quay and looks at the view
      frame(POSE.sit);
      runner.style.translate = `${mark.toFixed(1)}px`;
      return;
    }

    // the ground goes by at exactly the pace of her legs
    const speed = (wide * STRIDE * PACE) / 1000; // px per ms
    // measured once: how far each strip slides before it repeats
    const laps = [...scene.querySelectorAll<HTMLElement>(".scene-strip")].map(
      (strip) => ({
        strip,
        lap: (strip.firstElementChild as Element).getBoundingClientRect().width,
        drift: Number(strip.dataset.drift),
      }),
    );
    // the opening: the scene is drawn across from the left (see .scene in
    // globals.css) while the ground gets up to speed, and she rides in a
    // beat later, once there is something under her to run on
    const wait = 900;
    const arrive = 3200;
    const upTo = 2600; // how long the ground takes to reach her pace
    let raf = 0;
    // a beat after the page settles, so this doesn't start in the same
    // frame as the text being redrawn (the sheet waits as long; see .scene)
    const began = performance.now() + 300;

    // jumping: the space bar, or a finger where there is no keyboard
    const CROUCH = 80; // ms sinking before she goes
    const AIR = 640; // ms off the ground
    const SETTLE = 150; // ms giving at the knees after
    const high = wide * 0.7;
    let leapt = -1;
    let landed = false;
    let phase = 0; // where in her stride she is, shifted by each landing
    const leap = () => {
      if (leapt >= 0 || performance.now() - began < wait + 600) return;
      leapt = performance.now();
      scene.dataset.jumped = "";
      scene.dispatchEvent(new Event(LEAP_EVENT));
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      // space on a focused control is that control's (the name copies the
      // email with it), not hers
      const on = e.target as HTMLElement;
      if (on.closest?.("input, textarea, button, [role=button]")) return;
      e.preventDefault();
      leap();
    };
    // a finger on a touch screen counts, since a phone has no space bar; a
    // mouse click doesn't
    const onTap = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return;
      const on = e.target as HTMLElement;
      if (on.closest?.("a, button, [role=button], .net, .dock")) return;
      leap();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onTap);

    // things in the road, each at a place along the ground
    const roll = dice(5);
    const gap = () => speed * 1000 * (1.7 + roll() * 1.9);
    const count = runner.querySelector<HTMLElement>(".runner-count");
    let cleared = 0;
    // the first one reaches her about two seconds after she has arrived,
    // while the label saying how to jump is still up
    let last = speed * 5700;
    const hurdles = [...scene.querySelectorAll<HTMLElement>(".hurdle")].map(
      (el) => {
        const at = last;
        last += gap();
        return { el, at, done: false, tall: el.getBoundingClientRect().height };
      },
    );

    const step = (now: number) => {
      const t = Math.max(0, now - began);
      const gone = speed * (t < upTo ? (t * t) / (2 * upTo) : t - upTo / 2);
      for (const { strip, lap, drift } of laps) {
        strip.style.translate = `${(-((gone * drift) % lap)).toFixed(1)}px`;
      }
      // coming in, she also covers the ground between the edge and her mark
      const in01 = Math.min(1, Math.max(0, (t - wait) / arrive));
      const come = (mark + wide) * (1 - (1 - in01) ** 3);
      // a jump in three parts: she sinks to push off, goes over stretched
      // out and then reaching down, and lands in a crouch
      let up = 0;
      let air = -1;
      let tilt = 0;
      let squash = 0; // + is sunk and wide, - is stretched and tall
      if (leapt >= 0) {
        const e = now - leapt;
        if (e < CROUCH) {
          squash = Math.sin((e / CROUCH) * (Math.PI / 2));
          tilt = -5 * squash;
          air = POSE.crouch;
        } else if (e < CROUCH + AIR) {
          const p = (e - CROUCH) / AIR;
          up = high * 4 * p * (1 - p);
          tilt = -5 * (1 - p) ** 6 - 15 * Math.sin(WAVE * p);
          squash = -0.7 * Math.max(0, 1 - p / 0.3);
          air = p < 0.6 ? POSE.leap : POSE.reach;
          landed = false;
        } else if (e < CROUCH + AIR + SETTLE) {
          if (!landed) {
            landed = true;
            // out of the crouch she runs on from the front paws down, a
            // quarter of the way into her stride
            const now01 = ((gone + come) / (wide * STRIDE)) % 1;
            phase = (0.25 - (LAND_HOLD / 1000) * PACE - now01 + 2) % 1;
            scene.dispatchEvent(new Event(LAND_EVENT));
          }
          if (e - CROUCH - AIR < LAND_HOLD) air = POSE.land;
          squash = 0.8 * Math.sin(((e - CROUCH - AIR) / SETTLE) * Math.PI);
        } else leapt = -1;
      }
      runner.style.rotate = `${tilt.toFixed(1)}deg`;
      runner.style.scale = `${(1 + 0.05 * squash).toFixed(3)} ${(1 - 0.1 * squash).toFixed(3)}`;
      runner.style.translate = `${(come - wide).toFixed(1)}px ${(-up).toFixed(1)}px`;
      frame(
        air >= 0
          ? air
          : Math.floor((((gone + come) / (wide * STRIDE) + phase) % 1) * RUN),
      );

      for (const h of hurdles) {
        const x = mark + wide * 0.5 + (h.at - gone);
        if (x < -60) {
          // gone by: back of the queue, stood up again
          h.at = Math.max(last, gone + width) + gap();
          last = h.at;
          h.done = false;
          delete h.el.dataset.down;
          continue;
        }
        h.el.style.translate = `${x.toFixed(1)}px`;
        if (!h.done && Math.abs(h.at - gone) < wide * 0.14) {
          h.done = true;
          if (up > h.tall * 0.9) cleared += 1;
          else {
            cleared = 0;
            h.el.dataset.down = "";
          }
          if (count) count.dataset.n = String(cleared).padStart(2, "0");
        }
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onTap);
      delete runner.dataset.here;
    };
  }, [show, width, built]);

  const strip = (s: Strip, key: number) => (
    <div
      key={key}
      className="scene-strip"
      data-drift={s.drift}
      data-stage={s.stage}
    >
      {Array.from(
        { length: width ? Math.ceil(width / (s.wide * 0.55)) + 1 : 0 },
        (_, i) => (
          <svg
            // biome-ignore lint/suspicious/noArrayIndexKey: identical copies side by side
            key={i}
            viewBox={`0 0 ${s.wide} ${built.tall}`}
            style={{ width: `calc(var(--u) * ${s.wide}px)` }}
            aria-hidden="true"
          >
            {/* drawn once; the copies beside it point back at the first */}
            {i === 0 ? (
              <g id={`strip-${key}`}>{s.art}</g>
            ) : (
              <use href={`#strip-${key}`} />
            )}
          </svg>
        ),
      )}
    </div>
  );

  // the bridge: the far snow comes down behind it
  const behind = built.strips.findIndex((s) => s.drift === 1);

  return (
    <div
      ref={ref}
      className="scene"
      data-scene="bridge"
      data-season={season}
      data-show={show ? "" : undefined}
      aria-hidden="true"
      style={
        {
          "--tall": built.tall,
          "--ground": built.ground,
          "--snow-ink": WINTER.ink,
        } as React.CSSProperties
      }
    >
      {winter && <FlakeDefs />}
      {built.strips.map((s, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: strips in a fixed order
        <Fragment key={i}>
          {winter && i === behind && <Snowfall look={WINTER} depth="far" />}
          {strip(s, i)}
        </Fragment>
      ))}
      {winter ? <Snowfall look={WINTER} depth="mid" /> : <Leaves count={16} />}
      {Array.from({ length: HURDLES }, (_, i) => (
        <svg
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed few
          key={i}
          className="hurdle"
          viewBox="0 0 16 14"
          aria-hidden="true"
        >
          <Paths shapes={hurdle} />
        </svg>
      ))}
      <span ref={runnerRef} className="runner">
        <Cat id="cat" look={winter ? WINTER : undefined} />
        {winter && (
          <svg className="land-puff" viewBox="0 0 24 8" aria-hidden="true">
            <Paths shapes={puff(WINTER)} />
          </svg>
        )}
        <span className="runner-hint" />
        <span className="runner-count" />
      </span>
      {winter && (
        <span className="snow-clumps" aria-hidden="true">
          {Array.from({ length: 7 }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed few
            <span key={i} className="snow-clump" />
          ))}
        </span>
      )}
      {winter && <Snowfall look={WINTER} depth="near" />}
    </div>
  );
}
