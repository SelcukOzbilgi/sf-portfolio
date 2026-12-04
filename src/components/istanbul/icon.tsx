import { gen, Paths } from "@/components/sketch";

/**
 * the bosphorus bridge as the emblem in the byline, in place of the golden
 * gate drawing: straight towers of two legs and a cross-beam, the cable,
 * and the hangers leaning in a zigzag. pencil grey, like the bridge.
 */
export function Bosphorus({ seed }: { seed: number }) {
  const pen = { seed, roughness: 0.6, stroke: "#7d8288", strokeWidth: 1.2 };
  const thin = (k: number) => ({
    ...pen,
    seed: seed + k,
    strokeWidth: 0.8,
    roughness: 0.3,
  });
  // the same curve as the cable below, its height at x
  const cable = (x: number) => {
    const t = (x - 13.2) / 20;
    return 4.5 + 51 * t * (1 - t);
  };
  // between the towers: cable, road, cable, road...
  const at = (k: number): [number, number] => {
    const x = 16.2 + k * 2.8;
    return [x, k % 2 === 0 ? cable(x) : 23];
  };
  const zig = Array.from({ length: 5 }, (_, k) => {
    const [x0, y0] = at(k);
    const [x1, y1] = at(k + 1);
    return gen.line(x0, y0, x1, y1, thin(10 + k));
  });
  return (
    <svg
      className="sign"
      viewBox="0 0 46 32"
      style={{ width: `${46 / 32}em` }}
      aria-hidden="true"
    >
      <Paths
        shapes={[
          // the road
          gen.line(2, 23, 44, 23, pen),
          // two towers, each two legs and a beam across the top and middle
          ...[11.6, 31.6].flatMap((x, i) => [
            gen.line(x, 4, x, 29, { ...pen, seed: seed + 1 + i * 4 }),
            gen.line(x + 3.2, 4, x + 3.2, 29, {
              ...pen,
              seed: seed + 2 + i * 4,
            }),
            gen.line(x - 0.4, 5, x + 3.6, 5, thin(3 + i * 4)),
            gen.line(x - 0.4, 13.5, x + 3.6, 13.5, thin(4 + i * 4)),
          ]),
          // the cable, slung tower to tower and down to the ends
          gen.path("M2 21 Q8 18 13.2 4.5 Q23 30 33.2 4.5 Q38 18 44 21", {
            ...pen,
            seed: seed + 20,
            strokeWidth: 1.1,
          }),
          ...zig,
        ]}
      />
    </svg>
  );
}
