/*
 * how winter looks: pencil snow coming down, and settling on the bridge a
 * layer at a time until it melts away and starts again (see winter.css).
 */

export type Look = {
  /** the ink the snow is drawn in, and the paler one its caps are filled with */
  ink: string;
  tint: string;
  /** flakes far (behind the bridge), middle and near (in front of her) */
  counts: [number, number, number];
  /** how hard the wind blows them back the way she came, 1 = the leaves' */
  wind: number;
  /** how deep each layer of the pile on the bridge is, thinnest first */
  depths: number[];
};

export const WINTER: Look = {
  ink: "#9c9c9c",
  tint: "#c3c8d0",
  counts: [10, 12, 5],
  wind: 0.5,
  depths: [0.45, 0.9, 1.35, 1.85],
};
