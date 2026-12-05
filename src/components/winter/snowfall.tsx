import { type RefObject, useEffect } from "react";
import { Paths } from "@/components/sketch";
import { flakeShapes } from "@/components/winter/draw";
import type { Look } from "@/components/winter/look";

/*
 * snow coming down through the scene, in three depths: far (behind the
 * bridge), middle and near (in front of her). a span per flake with css
 * keyframes, the way the autumn leaves come down; no script per frame.
 */

export type Depth = "far" | "mid" | "near";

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

type Band = {
  size: [number, number]; // px across, before --u
  fall: [number, number]; // seconds from top to bottom
  opacity: number;
  kinds: number[]; // which of flakeShapes()
};

const BANDS: Record<Depth, Band> = {
  far: { size: [4.5, 7], fall: [13, 19], opacity: 0.6, kinds: [2, 4, 5, 5] },
  mid: { size: [7, 10], fall: [8, 12], opacity: 0.9, kinds: [0, 1, 2, 3] },
  near: { size: [11, 15], fall: [5, 7.5], opacity: 1, kinds: [0, 1, 3] },
};

const DEPTHS: Depth[] = ["far", "mid", "near"];

/** the flake drawings, once, for every flake on the page to point at */
export function FlakeDefs() {
  return (
    <svg className="snow-defs" aria-hidden="true">
      {flakeShapes().map((shapes, k) => (
        <symbol
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed set
          key={k}
          id={`snowflake-${k}`}
          viewBox="-6 -6 12 12"
          overflow="visible"
        >
          <Paths shapes={shapes} fixedWeight />
        </symbol>
      ))}
    </svg>
  );
}

/** one depth of falling snow */
export function Snowfall({ look, depth }: { look: Look; depth: Depth }) {
  const band = BANDS[depth];
  const at = DEPTHS.indexOf(depth);
  const roll = dice(35 + at * 7);
  return (
    <div className="snow-layer" data-depth={depth}>
      {Array.from({ length: look.counts[at] }, (_, i) => {
        const fall = band.fall[0] + roll() * (band.fall[1] - band.fall[0]);
        const kind = band.kinds[Math.floor(roll() * band.kinds.length)];
        return (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed handful
            key={i}
            className="flake"
            style={
              {
                "--x": `${n(roll() * 118 - 4)}%`,
                "--s": `${n(band.size[0] + roll() * (band.size[1] - band.size[0]))}px`,
                "--d": `${n(fall)}s`,
                "--delay": `${n(-roll() * fall)}s`,
                "--w": `${n(1.6 + roll() * 2.2)}s`,
                "--o": band.opacity,
                "--blow": `${Math.round(-200 * look.wind * (0.5 + roll()))}px`,
              } as React.CSSProperties
            }
          >
            <svg viewBox="-6 -6 12 12" aria-hidden="true">
              <use href={`#snowflake-${kind}`} />
            </svg>
          </span>
        );
      })}
    </div>
  );
}

/** sent by the scene each time she jumps */
export const LEAP_EVENT = "scene:leap";
/** and each time she comes down again */
export const LAND_EVENT = "scene:land";

/**
 * what winter does besides drawing: the snow shaken off her back when she
 * jumps, a puff of it where she lands, and everything paused while the tab
 * is hidden
 */
export function useWinter(ref: RefObject<HTMLElement | null>, on: boolean) {
  useEffect(() => {
    const scene = ref.current;
    if (!scene || !on) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // she shakes, and the snow on her back breaks up into a few clumps that
    // fly up and back, fall, and melt away (some on the road, which carries
    // them off); then it builds up on her again while she runs
    const onLeap = () => {
      if (calm) return;
      const cat = scene.querySelector<SVGSVGElement>(".runner .cat");
      const snow = scene.querySelector<SVGGElement>(".back-snow");
      if (!cat || !snow) return;
      cat.animate(
        [
          { transform: "none" },
          { transform: "rotate(-5deg)" },
          { transform: "rotate(4deg)" },
          { transform: "rotate(-2deg)" },
          { transform: "none" },
        ],
        { duration: 220, easing: "ease-in-out" },
      );

      const box = scene.getBoundingClientRect();
      const lay = snow.getBoundingClientRect();
      const body = cat.getBoundingClientRect();
      const unit = body.height / 40; // px to one unit of her drawing
      const ground = body.bottom - 1.5 * unit - box.top;
      const road = (body.width * 2.7) / 1000; // px a ms, as in scenes.tsx
      const clumps = scene.querySelectorAll<HTMLElement>(".snow-clump");
      clumps.forEach((clump, k) => {
        const r = Math.random();
        const x0 =
          lay.left - box.left + (lay.width * (k + 0.5)) / clumps.length;
        const y0 = lay.top - box.top + lay.height * 0.4;
        const vx = -(0.015 + 0.06 * r) * unit; // back the way she came
        const vy = -(0.07 + 0.09 * Math.random()) * unit; // and up
        const g = 0.0011 * unit;
        const life = 520 + 280 * Math.random();
        const size = (0.7 + 0.7 * Math.random()).toFixed(2);
        const frames: Keyframe[] = [];
        let down = -1;
        for (let i = 0; i <= 10; i++) {
          const t = (life * i) / 10;
          let x = x0 + vx * t;
          let y = y0 + vy * t + 0.5 * g * t * t;
          if (y >= ground) {
            if (down < 0) down = t;
            y = ground;
            x -= road * (t - down);
          }
          frames.push({
            transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${size})`,
            opacity: i < 6 ? 1 : 1 - (i - 6) / 4,
          });
        }
        clump.animate(frames, { duration: life, easing: "linear" });
      });

      snow.animate(
        [
          { opacity: 1, transform: "none" },
          { opacity: 0, transform: "scale(1.1, 0.6)", offset: 0.03 },
          { opacity: 0, transform: "scale(0.4, 0.1)", offset: 0.25 },
          { opacity: 0.7, transform: "scale(0.6, 0.35)", offset: 0.45 },
          { opacity: 1, transform: "scale(0.85, 0.7)", offset: 0.7 },
          { opacity: 1, transform: "none" },
        ],
        { duration: 6000, easing: "linear" },
      );
    };
    const onLand = () => {
      if (calm) return;
      scene.querySelector(".land-puff")?.animate(
        [
          { opacity: 0, transform: "scale(0.5, 0.3)" },
          { opacity: 1, transform: "scale(1, 1)", offset: 0.25 },
          { opacity: 0, transform: "scale(1.35, 1.2) translateY(-8%)" },
        ],
        { duration: 520, easing: "ease-out" },
      );
    };
    const onHide = () =>
      scene.toggleAttribute(
        "data-paused",
        document.visibilityState === "hidden",
      );

    scene.addEventListener(LEAP_EVENT, onLeap);
    scene.addEventListener(LAND_EVENT, onLand);
    document.addEventListener("visibilitychange", onHide);
    onHide();
    return () => {
      scene.removeEventListener(LEAP_EVENT, onLeap);
      scene.removeEventListener(LAND_EVENT, onLand);
      document.removeEventListener("visibilitychange", onHide);
      scene.removeAttribute("data-paused");
    };
  }, [ref, on]);
}
