import rough from "roughjs";
import type { Drawable } from "roughjs/bin/core";
import { LABEL_FAMILY } from "@/components/options";

/*
 * everything hand-drawn on the page. rough.js works out the wobbly strokes;
 * every shape has its own seed, so each one is drawn differently but comes
 * out the same on the server and in the browser.
 */

export const gen = rough.generator();

const INK = "#141414";
const PEN = "#9c9c9c"; // the lines under links: pencil, not ink
const TEA = "#b4501e"; // strong black tea, brewed red
const SPOON = "#7d838b"; // a steel teaspoon
const SPOON_BOWL = "#aab0b8";

// node and the browser disagree in the last decimal place of sines and
// cosines, which is enough to trip react's hydration check; two places is
// plenty for a drawing
const tidy = (d: string) =>
  d.replace(/-?\d+\.\d+/g, (n) => Number(n).toFixed(2));

export function Paths({
  shapes,
  fixedWeight,
}: {
  shapes: Drawable[];
  /** keep the stroke the same weight when the drawing is stretched */
  fixedWeight?: boolean;
}) {
  return (
    <>
      {shapes.flatMap((shape, s) =>
        gen.toPaths(shape).map((p, i) => (
          <path
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed drawing
            key={`${s}-${i}`}
            d={tidy(p.d)}
            stroke={p.stroke}
            strokeWidth={p.strokeWidth}
            fill={p.fill ?? "none"}
            strokeLinecap="round"
            vectorEffect={fixedWeight ? "non-scaling-stroke" : undefined}
          />
        )),
      )}
    </>
  );
}

/** a pen line to sit under a link, as a css background image */
export function underline(seed: number) {
  const tilt = (seed % 5) - 2;
  const line = gen.line(3, 6 + tilt * 0.6, 197, 6 - tilt * 0.6, {
    seed,
    roughness: 1.1 + (seed % 3) * 0.35,
    bowing: 1.4,
  });
  const paths = gen
    .toPaths(line)
    .map(
      (p) =>
        `<path d='${tidy(p.d)}' stroke='${PEN}' stroke-width='1.5' fill='none' stroke-linecap='round' vector-effect='non-scaling-stroke'/>`,
    )
    .join("");
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 12' preserveAspectRatio='none'>${paths}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** a small drawn sign with a letter or two inside */
export function Sign({
  shape,
  label,
  seed,
  style,
}: {
  shape: "diamond" | "box" | "circle";
  label: string;
  seed: number;
  style?: React.CSSProperties;
}) {
  const options = { seed, roughness: 0.9, stroke: INK, strokeWidth: 1.6 };
  const drawn =
    shape === "diamond"
      ? gen.polygon(
          [
            [3, 16],
            [28, 3],
            [53, 16],
            [28, 29],
          ],
          options,
        )
      : shape === "box"
        ? gen.rectangle(4, 4, 30, 24, options)
        : gen.circle(18, 16, 27, options);
  const width = shape === "diamond" ? 56 : shape === "box" ? 38 : 36;
  return (
    <svg
      className="sign ink"
      viewBox={`0 0 ${width} 32`}
      style={{ ...style, width: `${width / 32}em` }}
      aria-hidden="true"
    >
      <Paths shapes={[drawn]} />
      <text
        x={shape === "diamond" ? 28 : shape === "box" ? 19 : 18}
        y="20.5"
        textAnchor="middle"
        fontFamily={`"${LABEL_FAMILY}", sans-serif`}
        fontWeight="700"
        fontSize="11"
        fill={INK}
      >
        {label}
      </text>
    </svg>
  );
}

/** a quick globe, for "the internet" */
export function Globe({
  seed,
  style,
}: {
  seed: number;
  style?: React.CSSProperties;
}) {
  const options = { seed, roughness: 0.9, stroke: INK, strokeWidth: 1.5 };
  return (
    <svg
      className="sign ink"
      viewBox="0 0 34 32"
      style={{ ...style, width: `${34 / 32}em` }}
      aria-hidden="true"
    >
      <Paths
        shapes={[
          gen.circle(17, 16, 27, options),
          gen.ellipse(17, 16, 12, 27, { ...options, seed: seed + 1 }),
          gen.line(4, 16, 30, 16, { ...options, seed: seed + 2 }),
          gen.arc(17, 4, 24, 12, 0.35, Math.PI - 0.35, false, {
            ...options,
            seed: seed + 3,
            strokeWidth: 1.2,
          }),
          gen.arc(17, 28, 24, 12, Math.PI + 0.35, 2 * Math.PI - 0.35, false, {
            ...options,
            seed: seed + 4,
            strokeWidth: 1.2,
          }),
        ]}
      />
    </svg>
  );
}

/*
 * a fountain: a wide fluted basin on a plinth, a smaller bowl above it, and
 * water falling from the jet in a dome of broken lines.
 */
export function Fountain({ seed }: { seed: number }) {
  const pen = { seed, roughness: 0.7, stroke: INK, strokeWidth: 1.3 };
  const water = {
    fill: "none",
    stroke: "#1f4fff",
    strokeWidth: 1.1,
    strokeLinecap: "round" as const,
    strokeDasharray: "2.2 2",
  };
  return (
    <svg
      className="sign"
      viewBox="0 0 36 32"
      style={{ width: `${36 / 32}em` }}
      aria-hidden="true"
    >
      {/* the water first, so the stone is drawn over it: outer sheets from
          the jet to the basin, inner ones from the bowl */}
      <path d="M18 4.5 C9 5.5 5 13 4.5 21" {...water} />
      <path d="M18 4.5 C27 5.5 31 13 31.5 21" {...water} />
      <path d="M18 5.5 C13.5 6.5 11.5 9.5 11 13" {...water} />
      <path d="M18 5.5 C22.5 6.5 24.5 9.5 25 13" {...water} />
      <path d="M11.5 15.5 C9 17 8 19 7.5 21" {...water} />
      <path d="M24.5 15.5 C27 17 28 19 28.5 21" {...water} />
      <Paths
        shapes={[
          // plinth, basin and its rim
          gen.line(5, 30, 31, 30, { ...pen, strokeWidth: 1.5 }),
          gen.path("M3.5 21.5 L6.5 27.5 H29.5 L32.5 21.5", {
            ...pen,
            seed: seed + 1,
          }),
          gen.ellipse(18, 21.5, 29, 3.4, { ...pen, seed: seed + 2 }),
          // the fluting round the basin
          ...[11, 18, 25].map((x, i) =>
            gen.line(x, 24, x + (x - 18) * 0.06, 27, {
              ...pen,
              seed: seed + 3 + i,
              strokeWidth: 0.8,
            }),
          ),
          // stem, upper bowl, and the jet
          gen.line(18, 14.5, 18, 20.5, { ...pen, seed: seed + 11 }),
          gen.path("M11 12.5 C12.5 16 23.5 16 25 12.5", {
            ...pen,
            seed: seed + 12,
          }),
          gen.ellipse(18, 12.5, 14, 2.2, { ...pen, seed: seed + 13 }),
          gen.line(18, 7, 18, 12, { ...pen, seed: seed + 14 }),
        ]}
      />
    </svg>
  );
}

/*
 * the socials, drawn in the same hand as the other signs: no frames, just a
 * simple mark each, on its own seed.
 */
export type SocialKind =
  | "linkedin"
  | "cosmos"
  | "scholar"
  // the three corners of the work page
  | "tie"
  | "laptop"
  | "notebook";

export function SocialSign({ kind, seed }: { kind: SocialKind; seed: number }) {
  const pen = { seed, roughness: 0.8, stroke: INK, strokeWidth: 1.7 };
  const bold = { ...pen, strokeWidth: 2.8, roughness: 0.6 };
  const inked = { ...pen, fill: INK, fillStyle: "solid" as const };

  let shapes: Drawable[];
  if (kind === "linkedin") {
    // "in", lettered with a broad pen: the dot, the stem, then the n
    shapes = [
      gen.circle(8.5, 7.5, 3.6, { ...inked, seed: seed + 1 }),
      gen.line(8.5, 13.5, 8.5, 26, { ...bold, seed: seed + 2 }),
      gen.line(15.5, 13.5, 15.5, 26, { ...bold, seed: seed + 3 }),
      gen.path("M15.5 18.5 C16 12.5 25.5 12 25.5 18.5 V26", {
        ...bold,
        seed: seed + 4,
      }),
    ];
  } else if (kind === "cosmos") {
    // a ring of six dots, pen wobble and all
    shapes = Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return gen.circle(16 + Math.cos(a) * 8.5, 16 + Math.sin(a) * 8.5, 4.6, {
        ...inked,
        seed: seed + 3 + i,
        roughness: 0.9,
        strokeWidth: 1.3,
      });
    });
  } else if (kind === "tie") {
    // professional: a necktie under a shirt collar, knot and all
    shapes = [
      gen.path("M7 6 L16 11 L25 6", { ...pen, seed: seed + 1 }),
      gen.polygon(
        [
          [13.4, 10],
          [18.6, 10],
          [17.6, 13.6],
          [14.4, 13.6],
        ],
        { ...inked, seed: seed + 2 },
      ),
      gen.path("M14.4 13.6 L12 24 L16 28.5 L20 24 L17.6 13.6", {
        ...pen,
        seed: seed + 3,
      }),
      gen.line(13.4, 19.5, 18.4, 17.5, {
        ...pen,
        seed: seed + 4,
        strokeWidth: 1.1,
      }),
    ];
  } else if (kind === "laptop") {
    // hackathons: a laptop up all night, a spark of lightning on the screen
    shapes = [
      gen.rectangle(7, 7.5, 18, 13, { ...pen, seed: seed + 1 }),
      gen.path("M3.5 24.5 H28.5 L26 20.5 H6 Z", { ...pen, seed: seed + 2 }),
      gen.polygon(
        [
          [17.4, 9.4],
          [12.8, 14.8],
          [15.8, 14.8],
          [14.4, 18.8],
          [19.2, 13],
          [16.2, 13],
        ],
        { ...inked, seed: seed + 3, strokeWidth: 1 },
      ),
    ];
  } else if (kind === "notebook") {
    // blog: an open notebook, a few lines written, a pencil across it
    shapes = [
      gen.rectangle(5, 5.5, 17, 22, { ...pen, seed: seed + 1 }),
      ...[11, 15, 19].map((y, i) =>
        gen.line(8.5, y, 18.5 - i * 2, y, {
          ...pen,
          seed: seed + 2 + i,
          strokeWidth: 1.1,
        }),
      ),
      gen.path("M28.5 9.5 L18 26 L16.4 28.4 L16.8 25.6 L27.2 8.7 Z", {
        ...pen,
        seed: seed + 6,
        strokeWidth: 1.3,
        fill: "#fff",
        fillStyle: "solid",
      }),
    ];
  } else {
    // a mortarboard: the flat top, the cap under it, the tassel
    shapes = [
      gen.polygon(
        [
          [16, 7],
          [28, 13],
          [16, 19],
          [4, 13],
        ],
        { ...pen, seed: seed + 1 },
      ),
      gen.path("M9.5 16.5 V22 C12 26 20 26 22.5 22 V16.5", {
        ...pen,
        seed: seed + 2,
      }),
      gen.line(28, 13, 28, 22, { ...pen, seed: seed + 3 }),
    ];
  }

  return (
    <svg className="social" viewBox="0 0 32 32" aria-hidden="true">
      <Paths shapes={shapes} />
    </svg>
  );
}

/** a briefcase, for the work page: the case, its handle, the seam and clasp */
export function Case({ seed }: { seed: number }) {
  const pen = { seed, roughness: 0.8, stroke: INK, strokeWidth: 1.4 };
  return (
    <svg
      className="sign ink"
      viewBox="0 0 36 32"
      style={{ width: `${36 / 32}em` }}
      aria-hidden="true"
    >
      <Paths
        shapes={[
          gen.rectangle(4, 10, 28, 17, pen),
          gen.path("M13 10 V6.5 H23 V10", { ...pen, seed: seed + 1 }),
          gen.line(4.5, 17, 31.5, 17, {
            ...pen,
            seed: seed + 2,
            strokeWidth: 1,
          }),
          gen.rectangle(16, 15, 4, 4, {
            ...pen,
            seed: seed + 3,
            strokeWidth: 1,
          }),
        ]}
      />
    </svg>
  );
}

/*
 * a glass of tea, for the life page: the tulip-waisted glass istanbul drinks
 * it from, on its saucer, tea scribbled in, a wisp of steam above.
 *
 * a teaspoon waits out of sight; on the link's hover or focus (or a first
 * tap) it slides down into the glass and stirs, the tea rings and the steam
 * lifts (globals.css, "the tea glass"). drawn in this order so the spoon
 * sits behind the tea and the glass's rim, inside the glass.
 */
export function Tea({ seed }: { seed: number }) {
  const pen = { seed, roughness: 0.6, stroke: INK, strokeWidth: 1.3 };
  const steel = { roughness: 0.45, stroke: SPOON, strokeWidth: 0.85 };
  return (
    <svg
      className="sign ink tea"
      viewBox="0 0 30 32"
      style={{ width: `${30 / 32}em` }}
      aria-hidden="true"
    >
      {/* the spoon: a small oval bowl and a long thin handle, drawn upright
          with the bowl at the origin, then leant against the rim */}
      <g className="tea-spoon">
        <g className="tea-stir">
          <g transform="translate(15 21.6) rotate(14)">
            <Paths
              shapes={[
                gen.line(0, -1.9, 0, -22.4, { ...steel, seed: seed + 7 }),
                gen.ellipse(0, -22.9, 1.3, 1.9, {
                  ...steel,
                  seed: seed + 8,
                  strokeWidth: 0.7,
                }),
                gen.ellipse(0, 0, 2.5, 4, {
                  ...steel,
                  seed: seed + 9,
                  fill: SPOON_BOWL,
                  fillStyle: "solid",
                }),
              ]}
            />
          </g>
        </g>
      </g>
      <Paths
        shapes={[
          // the tea, up to just under the rim
          gen.path(
            "M9 12 C9.6 15 11.8 16 11.8 18 C11.8 21 9 22.5 9.6 26.5 H20.4 C21 22.5 18.2 21 18.2 18 C18.2 16 20.4 15 21 12 Z",
            {
              seed: seed + 1,
              roughness: 0.7,
              stroke: "none",
              fill: TEA,
              fillStyle: "hachure",
              hachureGap: 1.6,
              fillWeight: 0.7,
              hachureAngle: -40,
            },
          ),
        ]}
      />
      {/* rings on the tea while it's stirred */}
      <g className="tea-rings">
        <ellipse cx="15" cy="12.6" rx="4.6" ry="0.9" />
        <ellipse cx="15" cy="12.6" rx="4.6" ry="0.9" />
      </g>
      <Paths
        shapes={[
          // the glass
          gen.path(
            "M8 9 C8.6 14 11.6 15.6 11.6 18 C11.6 21 8 22.6 9 27 M22 9 C21.4 14 18.4 15.6 18.4 18 C18.4 21 22 22.6 21 27",
            { ...pen, seed: seed + 2 },
          ),
          gen.line(7.5, 9, 22.5, 9, { ...pen, seed: seed + 3 }),
          // the saucer
          gen.ellipse(15, 28, 25, 3.6, { ...pen, seed: seed + 4 }),
        ]}
      />
      <g className="tea-steam">
        <Paths
          shapes={[
            gen.curve(
              [
                [13, 6.5],
                [12, 4.5],
                [13.5, 2.8],
                [12.5, 1],
              ],
              { ...pen, seed: seed + 5, stroke: PEN, strokeWidth: 0.9 },
            ),
            gen.curve(
              [
                [17, 6.5],
                [16, 4.8],
                [17.5, 3],
              ],
              { ...pen, seed: seed + 6, stroke: PEN, strokeWidth: 0.9 },
            ),
          ]}
        />
      </g>
    </svg>
  );
}

/*
 * a pot on the boil, for what's still cooking: a stockpot with its two
 * handles, the lid on with a knob, two wisps of steam above. the lid
 * rattles now and then and the steam rises (page.css, "the pot"); drawn
 * still, it's the same pot with the lid down and the steam there
 */
export function Pot({ seed }: { seed: number }) {
  const pen = { seed, roughness: 0.6, stroke: INK, strokeWidth: 1.2 };
  const wisp = { ...pen, stroke: PEN, strokeWidth: 0.9 };
  return (
    <svg className="pot" viewBox="0 0 40 32" aria-hidden="true">
      <g className="pot-steam">
        <Paths
          shapes={[
            gen.curve(
              [
                [16, 9.5],
                [15, 7.5],
                [16.6, 5.6],
                [15.6, 3.4],
              ],
              { ...wisp, seed: seed + 1 },
            ),
          ]}
        />
      </g>
      <g className="pot-steam">
        <Paths
          shapes={[
            gen.curve(
              [
                [24, 9.5],
                [23, 7.7],
                [24.6, 5.8],
                [23.6, 3.6],
              ],
              { ...wisp, seed: seed + 2 },
            ),
          ]}
        />
      </g>
      <g className="pot-lid">
        <Paths
          shapes={[
            // the lid's dome and rim, and its knob
            gen.path("M9 15.6 C10.5 11.6 29.5 11.6 31 15.6", {
              ...pen,
              seed: seed + 3,
            }),
            gen.line(8, 15.6, 32, 15.6, { ...pen, seed: seed + 4 }),
            gen.ellipse(20, 10.9, 3.2, 2.2, {
              ...pen,
              seed: seed + 5,
              fill: INK,
              fillStyle: "solid",
            }),
          ]}
        />
      </g>
      <Paths
        shapes={[
          // the pot, a little narrower at the foot, and its handles
          gen.path(
            "M9.4 16.8 L10.6 27 C10.8 28.8 29.2 28.8 29.4 27 L30.6 16.8",
            {
              ...pen,
              seed: seed + 6,
            },
          ),
          gen.line(9, 16.8, 31, 16.8, { ...pen, seed: seed + 7 }),
          gen.path("M9.6 18.6 H6.6 C5.2 18.6 5.2 21.4 6.6 21.4 H9.9", {
            ...pen,
            seed: seed + 8,
          }),
          gen.path("M30.4 18.6 H33.4 C34.8 18.6 34.8 21.4 33.4 21.4 H30.1", {
            ...pen,
            seed: seed + 9,
          }),
        ]}
      />
    </svg>
  );
}

/** a pencil line across the column, between one thing and the next */
export function Rule({ seed }: { seed: number }) {
  return (
    <svg
      className="rule"
      viewBox="0 0 400 8"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <Paths
        fixedWeight
        shapes={[
          gen.line(2, 4 + (seed % 3) - 1, 398, 4 - (seed % 3) + 1, {
            seed,
            roughness: 1.2,
            bowing: 2,
            stroke: PEN,
            strokeWidth: 1.1,
          }),
        ]}
      />
    </svg>
  );
}
