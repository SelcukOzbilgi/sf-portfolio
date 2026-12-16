import { useEffect, useRef } from "react";
import type { Drawable } from "roughjs/bin/core";
import { gen } from "@/components/sketch";
import { COVERED_EVENT, pageCovered } from "@/utils/covered";

/*
 * beside the life page's heading: someone riding a curling wave, drawn in
 * the same wobbly line as everything else on the site but in colour.
 *
 * it all runs off one phase going round every few seconds: the wave swells
 * up into its curl and falls back while a swell rolls through it, the foam
 * rides the lip, and the surfer stays on the face, the board along its
 * slope: crouched as they carve up it, standing tall with arms out at the
 * top, leaning and pumping on the way down, with a little spray off the tail
 * at the turns. every frame is drawn afresh (the same seeds each time, so the
 * wobble holds still) and written straight into the paths, outside react.
 *
 * the server and the first render draw one pose, which is also all that
 * reduced motion gets. it stops while it's off screen or the tab is hidden.
 */

const LINE = "#17363f"; // the outline: deep sea green, softer than ink
const SEA = "#25a6bd";
const DEEP = "#13788f";
const SWELL = "#bfeaf1";
const FOAM = "#ffffff";
const BOARD = "#ffb21f";
const SUIT = "#f2584a";
const SKIN = "#e3a57c";
const HAIR = "#3a2a22";

const PERIOD = 5200; // ms for one swell
const STEP = 33; // ms between frames (about 30 a second is plenty)
const REST = 0.5; // the pose for the server and for reduced motion: on top

type Pt = [number, number];
type Seg = ["M" | "L", Pt] | ["C", Pt, Pt, Pt] | ["Z"];

// the wave at its middling height, before the swell moves it
const SEA_PATH: Seg[] = [
  ["M", [1, 41]],
  ["L", [1, 33]],
  ["C", [9, 32], [16, 28], [23, 21]],
  ["C", [30, 13], [38, 6], [48, 5]],
  ["C", [57, 4], [64, 10], [63, 18]],
  ["C", [62, 24], [55, 25], [53, 20]],
  ["C", [51, 16], [55, 13], [57, 15]],
  ["C", [52, 17], [49, 24], [50, 33]],
  ["C", [51, 37], [56, 39], [62, 40]],
  ["L", [62, 41]],
  ["Z"],
];
// the shadow inside the curl
const DEEP_PATH: Seg[] = [
  ["M", [57, 15]],
  ["C", [52, 17], [49, 24], [50, 33]],
  ["C", [51, 37], [56, 39], [62, 40]],
  ["C", [58, 34], [57, 26], [60, 20]],
  ["C", [59, 18], [58, 16], [57, 15]],
  ["Z"],
];
// the foam along the lip
const LIP_PATH: Seg[] = [
  ["M", [40, 7]],
  ["C", [44, 3], [50, 2], [55, 4]],
  ["C", [60, 6], [64, 11], [62, 16]],
  ["C", [60, 13], [57, 11], [54, 12]],
  ["C", [52, 9], [48, 8], [46, 10]],
  ["C", [44, 8], [42, 8], [40, 7]],
  ["Z"],
];
const FLECKS: [number, number, number][] = [
  [36.5, 9.5, 2.4],
  [33, 12.5, 1.6],
  [54.5, 16.5, 1.8],
];
const SWELL_LINE: Pt[] = [
  [6, 37],
  [16, 34],
  [26, 30],
  [34, 29],
];
// the face the surfer rides: the first two curves of the wave
const FACE: [Pt, Pt, Pt, Pt][] = [
  [
    [1, 33],
    [9, 32],
    [16, 28],
    [23, 21],
  ],
  [
    [23, 21],
    [30, 13],
    [38, 6],
    [48, 5],
  ],
];

const TAU = Math.PI * 2;

/** the wave at a phase: risen into its curl at 0.5, low at 0, a swell running through */
function bend([x, y]: Pt, p: number): Pt {
  const up = 0.5 - 0.5 * Math.cos(TAU * p);
  const near = Math.exp(-(((x - 46) / 16) ** 2));
  const height = 41 - y;
  const roll = Math.sin(TAU * (x / 28 - p)) * 0.8 * (height / 30);
  return [
    x - 1.1 + 2.2 * up * near,
    41 - height * (0.84 + 0.26 * up * near) + roll,
  ];
}

const pathOf = (segs: Seg[], p: number) =>
  segs
    .map((s) => {
      if (s[0] === "Z") return "Z";
      const pts = (s.slice(1) as Pt[]).map((q) => bend(q, p));
      return `${s[0]}${pts.map((q) => `${q[0].toFixed(2)} ${q[1].toFixed(2)}`).join(" ")}`;
    })
    .join(" ");

/** a point on the face, at u from 0 (bottom) to 2 (crest) */
function faceAt(u: number, p: number): Pt {
  const v = Math.min(2, Math.max(0, u));
  const i = Math.min(1, Math.floor(v));
  const t = v - i;
  const [a, b, c, d] = FACE[i].map((q) => bend(q, p));
  const s = 1 - t;
  return [
    s * s * s * a[0] +
      3 * s * s * t * b[0] +
      3 * s * t * t * c[0] +
      t ** 3 * d[0],
    s * s * s * a[1] +
      3 * s * s * t * b[1] +
      3 * s * t * t * c[1] +
      t ** 3 * d[1],
  ];
}

/** a point and the slope along the face. the slope is taken across a short
 * stretch either side rather than from the curve at that one point: the
 * face is two curves, and where they meet their directions differ a few
 * degrees, which would snap the board round in one frame */
function onFace(u: number, p: number): { at: Pt; angle: number } {
  const span = 0.18;
  const back = faceAt(u - span, p);
  const ahead = faceAt(u + span, p);
  return {
    at: faceAt(u, p),
    angle: Math.atan2(ahead[1] - back[1], ahead[0] - back[0]),
  };
}

// the surfer's poses, upright, feet on the board either side of 0 0 and
// facing the crest: [front knee, back knee, hip, chest, head, front elbow,
// front hand, back elbow, back hand]
type Pose = Pt[];
const POSES: { at: number; pose: Pose }[] = [
  {
    // at the bottom, turning: low, arms coming round
    at: 0,
    pose: [
      [4.6, -4.2],
      [-3.2, -4],
      [0.4, -7],
      [2, -12.6],
      [2.8, -16.2],
      [6, -12],
      [9, -12.6],
      [-3, -12],
      [-6.6, -12.8],
    ],
  },
  {
    // carving up the face as it rises: crouched, compressed
    at: 0.25,
    pose: [
      [5, -4],
      [-3.5, -3.5],
      [0, -6],
      [2.5, -11],
      [3.6, -14.6],
      [6, -9.5],
      [9, -8.5],
      [-2.5, -9],
      [-5.5, -8],
    ],
  },
  {
    // on top: standing tall, arms out for balance
    at: 0.5,
    pose: [
      [4.2, -5],
      [-3, -5],
      [0.2, -9],
      [0.8, -15],
      [1.2, -18.6],
      [5, -15.8],
      [9, -16.5],
      [-3.6, -15.6],
      [-7.6, -16.8],
    ],
  },
  {
    // coming down: leaning in, pumping
    at: 0.75,
    pose: [
      [5, -4.6],
      [-2.6, -4.4],
      [1, -7.5],
      [4, -12.5],
      [5.6, -15.8],
      [7.6, -11],
      [10.5, -10.4],
      [-1, -13.6],
      [-4, -15.8],
    ],
  },
];

function poseAt(p: number): Pose {
  const n = POSES.length;
  const k = Math.floor(p * n) % n;
  const a = POSES[k];
  const b = POSES[(k + 1) % n];
  let t = (p - a.at) * n;
  t = (1 - Math.cos(Math.PI * t)) / 2; // ease from one to the next
  return a.pose.map((q, j) => [
    q[0] + (b.pose[j][0] - q[0]) * t,
    q[1] + (b.pose[j][1] - q[1]) * t,
  ]);
}

const rot = ([x, y]: Pt, a: number): Pt => [
  x * Math.cos(a) - y * Math.sin(a),
  x * Math.sin(a) + y * Math.cos(a),
];

const solid = (fill: string, seed: number, stroke = LINE) => ({
  seed,
  roughness: 0.7,
  stroke,
  strokeWidth: 0.9,
  fill,
  fillStyle: "solid" as const,
});
const pen = (seed: number, stroke: string, strokeWidth: number) => ({
  seed,
  roughness: 0.5,
  stroke,
  strokeWidth,
});

type Frame = {
  sea: Drawable[];
  foam: Drawable[];
  rider: Drawable[];
  ride: string;
  spray: number;
};

/** everything at phase p */
function frame(p: number, seed: number): Frame {
  const flecks = FLECKS.map(([x, y, r], i) => {
    const [fx, fy] = bend([x, y], p);
    const glint = 1 + 0.18 * Math.sin(TAU * (p * 2 + i / 3));
    return gen.circle(fx, fy, r * glint, solid(FOAM, seed + 4 + i));
  });

  // where on the face: low as the wave is low, up near the lip as it rises
  const u = 1 - 0.3 * Math.cos(TAU * p);
  const { at, angle } = onFace(u, p);
  // the body stays mostly upright while the board follows the slope
  const lean = -angle * 0.7;
  const [kf, kb, hip, chest, head, ef, hf, eb, hb] = poseAt(p).map(
    (q, j): Pt => rot(q, j < 2 ? lean * 0.5 : lean),
  );
  const ff: Pt = [4, -0.6];
  const fb: Pt = [-4, -0.6];

  const rider = [
    // the board, along the face
    gen.path(
      "M-11 0.4 C-5 -1.8 5 -2 11 -0.8 C8.4 1.2 -2 2 -11 0.4 Z",
      solid(BOARD, seed + 7),
    ),
    gen.linearPath([ff, kf, hip], pen(seed + 8, SUIT, 1.8)),
    gen.linearPath([fb, kb, hip], pen(seed + 9, SUIT, 1.8)),
    gen.line(hip[0], hip[1], chest[0], chest[1], pen(seed + 10, SUIT, 3.4)),
    gen.linearPath([chest, ef, hf], pen(seed + 11, SUIT, 1.5)),
    gen.linearPath([chest, eb, hb], pen(seed + 12, SUIT, 1.5)),
    gen.circle(hf[0], hf[1], 1.3, solid(SKIN, seed + 13, "none")),
    gen.circle(hb[0], hb[1], 1.3, solid(SKIN, seed + 14, "none")),
    gen.circle(head[0], head[1], 3.6, {
      ...solid(SKIN, seed + 15),
      roughness: 0.25,
      strokeWidth: 0.7,
    }),
    gen.path(
      `M${(head[0] - 1.9).toFixed(2)} ${(head[1] - 0.6).toFixed(2)} c-0.1 -2.3 4 -2.6 3.9 -0.4 c-1 -0.7 -2.8 -0.6 -3.9 0.4 Z`,
      { ...solid(HAIR, seed + 16, "none"), roughness: 0.2 },
    ),
  ];

  return {
    sea: [
      gen.path(pathOf(SEA_PATH, p), solid(SEA, seed)),
      gen.path(pathOf(DEEP_PATH, p), solid(DEEP, seed + 1, "none")),
      gen.curve(
        SWELL_LINE.map((q) => bend(q, p)),
        pen(seed + 2, SWELL, 0.8),
      ),
    ],
    foam: [gen.path(pathOf(LIP_PATH, p), solid(FOAM, seed + 3)), ...flecks],
    rider,
    ride: `translate(${at[0].toFixed(2)} ${(at[1] - 0.3).toFixed(2)}) rotate(${((angle * 180) / Math.PI).toFixed(2)}) scale(0.82)`,
    // spray off the tail at the turns, top and bottom
    spray: Math.max(0, Math.cos(TAU * 2 * p)) ** 3,
  };
}

type Spec = { d: string; stroke: string; strokeWidth: number; fill: string };
const specs = (shapes: Drawable[]): Spec[] =>
  shapes.flatMap((shape) =>
    gen.toPaths(shape).map((q) => ({
      d: q.d.replace(/-?\d+\.\d+/g, (n) => Number(n).toFixed(2)),
      stroke: q.stroke,
      strokeWidth: q.strokeWidth,
      fill: q.fill ?? "none",
    })),
  );

function Layer({ shapes }: { shapes: Drawable[] }) {
  return (
    <>
      {specs(shapes).map((s, i) => (
        <path
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed set of strokes, redrawn in place
          key={i}
          d={s.d}
          stroke={s.stroke}
          strokeWidth={s.strokeWidth}
          fill={s.fill}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </>
  );
}

/** write a frame's strokes into a layer's existing paths */
function paint(g: SVGGElement | null, shapes: Drawable[]) {
  if (!g) return;
  const out = specs(shapes);
  const paths = g.children;
  const n = Math.min(out.length, paths.length);
  for (let i = 0; i < n; i++) {
    const el = paths[i];
    el.setAttribute("d", out[i].d);
    el.setAttribute("fill", out[i].fill);
  }
}

const SPRAY: Pt[] = [
  [-13, -1.6],
  [-15.5, -3.4],
  [-14, -5],
  [-17.5, -1.2],
];

export function Surfer({ seed = 61 }: { seed?: number }) {
  const svg = useRef<SVGSVGElement>(null);
  const sea = useRef<SVGGElement>(null);
  const foam = useRef<SVGGElement>(null);
  const ride = useRef<SVGGElement>(null);
  const rider = useRef<SVGGElement>(null);
  const spray = useRef<SVGGElement>(null);

  // one loop; only while it can be seen, and never for reduced motion
  // biome-ignore lint/correctness/useExhaustiveDependencies: refs only; seed is fixed per page
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let shown = false;
    let last = 0;
    let t = REST * PERIOD; // carries on from where it stopped
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (last && now - last < STEP) return;
      t += last ? Math.min(now - last, 100) : 0;
      last = now;
      const f = frame((t % PERIOD) / PERIOD, seed);
      paint(sea.current, f.sea);
      paint(foam.current, f.foam);
      paint(rider.current, f.rider);
      ride.current?.setAttribute("transform", f.ride);
      if (spray.current) {
        spray.current.style.opacity = f.spray.toFixed(2);
        spray.current.setAttribute(
          "transform",
          `scale(${(0.6 + 0.5 * f.spray).toFixed(2)})`,
        );
      }
    };
    const sync = () => {
      const go = shown && !document.hidden && !calm.matches && !pageCovered();
      if (go && !raf) {
        last = 0;
        raf = requestAnimationFrame(tick);
      } else if (!go && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    const seen = new IntersectionObserver((entries) => {
      shown = entries.some((e) => e.isIntersecting);
      sync();
    });
    seen.observe(el);
    document.addEventListener("visibilitychange", sync);
    // and under a modal (the life board) it rests too
    document.addEventListener(COVERED_EVENT, sync);
    calm.addEventListener("change", sync);
    return () => {
      seen.disconnect();
      document.removeEventListener("visibilitychange", sync);
      document.removeEventListener(COVERED_EVENT, sync);
      calm.removeEventListener("change", sync);
      cancelAnimationFrame(raf);
    };
  }, []);

  const f = frame(REST, seed);
  return (
    <svg className="surfer" ref={svg} viewBox="0 0 66 42" aria-hidden="true">
      <g ref={sea}>
        <Layer shapes={f.sea} />
      </g>
      <g ref={foam}>
        <Layer shapes={f.foam} />
      </g>
      <g ref={ride} transform={f.ride}>
        <g
          ref={spray}
          style={{ opacity: f.spray, transformOrigin: "-12px -1px" }}
        >
          {SPRAY.map(([x, y], i) => (
            <circle
              // biome-ignore lint/suspicious/noArrayIndexKey: fixed drops
              key={i}
              cx={x}
              cy={y}
              r={0.7 + (i % 2) * 0.35}
              fill={FOAM}
              stroke={SWELL}
              strokeWidth={0.4}
            />
          ))}
        </g>
        <g ref={rider}>
          <Layer shapes={f.rider} />
        </g>
      </g>
    </svg>
  );
}
