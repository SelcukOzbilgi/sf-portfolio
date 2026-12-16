import type { CSSProperties } from "react";
import { Paths } from "@/components/sketch";
import { CAT_H, CAT_W, drawPose, GROUND, type Pose, sittingParts } from "./cat";

/*
 * the sitting cat from the quay, for the life page, where she can be petted
 * and does a little something each time. she is drawn once (cat.tsx), in
 * layers: the far front leg, her body, the near front leg, the tail and the
 * head, each its own group, plus a shut-eyed head, a flicked tail and a
 * whole picture of her stretching. the css in page.css moves the layers and
 * swaps the pictures for each act (see `act` on the svg); every act starts
 * and ends in the plain sitting pose, and with motion turned down nothing
 * moves (blinking and purring just shut her eyes).
 */

export type Act =
  | "hop"
  | "tilt"
  | "look"
  | "spin"
  | "stretch"
  | "knead"
  | "blink"
  | "flick"
  | "groom"
  | "pounce";

/** how long each act takes, in ms; the css reads it from --act */
export const ACT_MS: Record<Act, number> = {
  hop: 800,
  tilt: 900,
  look: 1300,
  spin: 1200,
  stretch: 1600,
  knead: 1600,
  blink: 1400,
  flick: 800,
  groom: 1500,
  pounce: 1000,
};

// a long stretch, front paws out flat on the ground, back end up, tail high
const stretch: Pose = {
  shoulder: [41, 30.5],
  hip: [22.5, 18.5],
  arch: -1.6,
  head: [48.9, 27.6],
  nod: -8,
  front: [
    [54.4, GROUND],
    [52.8, GROUND],
  ],
  wrist: [-78, -75],
  hind: [
    [24.5, GROUND],
    [23, GROUND],
  ],
  heel: [-28, -25],
  tail: 40,
  wave: 0.3,
};

const SEED = 2900; // the seed of the sitting picture on the front page

let drawn: ReturnType<typeof draw> | null = null;
const draw = () => ({
  ...sittingParts(SEED),
  shut: sittingParts(SEED, { shut: true }).head,
  flicked: sittingParts(SEED, { flick: true }).tail,
  stretched: drawPose(stretch, 3300),
});
const pictures = () => {
  if (!drawn) drawn = draw();
  return drawn;
};

export function PetCat({
  act,
  className,
}: {
  act: Act | null;
  className?: string;
}) {
  const p = pictures();
  return (
    <svg
      className={className}
      viewBox={`0 0 ${CAT_W} ${CAT_H}`}
      aria-hidden="true"
      overflow="visible"
      data-act={act ?? undefined}
      style={act ? ({ "--act": `${ACT_MS[act]}ms` } as CSSProperties) : {}}
    >
      <g className="pc-sit">
        <g className="pc-far">
          <Paths shapes={p.far} />
        </g>
        <g className="pc-trunk">
          <Paths shapes={p.trunk} />
        </g>
        <g className="pc-near">
          <Paths shapes={p.near} />
        </g>
        <g className="pc-tail">
          <g className="pc-down">
            <Paths shapes={p.tail} />
          </g>
          <g className="pc-up">
            <Paths shapes={p.flicked} />
          </g>
        </g>
        <g className="pc-head">
          <g className="pc-open">
            <Paths shapes={p.head} />
          </g>
          <g className="pc-shut">
            <Paths shapes={p.shut} />
          </g>
        </g>
      </g>
      <g className="pc-stretch">
        <Paths shapes={p.stretched} />
      </g>
    </svg>
  );
}
