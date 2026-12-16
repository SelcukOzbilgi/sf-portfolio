/*
 * places, for the globe beside the slices on the life page
 * (components/ui/cobe-globe-polaroids.tsx): each is a polaroid pinned to
 * where the photo was taken.
 *
 * to add one (efe): drop the photo in public/images/travel/ (a square-ish
 * crop reads best; it shows small), then add a line below with the country
 * and a caption. the coordinates can be left as [0, 0] and filled in for
 * you. `id` is any short lowercase name, unique, letters, digits and
 * dashes only (it becomes a css name). `rotate` is how much the polaroid
 * leans, a few degrees either way.
 *
 * TODO(efe): the three below are placeholders with drawn stand-in pictures;
 * swap in real photos and places.
 */

export interface Place {
  id: string;
  country: string;
  /** [latitude, longitude] in degrees */
  location: [number, number];
  /** under public/, e.g. "/images/travel/istanbul.jpg" */
  image: string;
  caption: string;
  /** degrees */
  rotate: number;
}

export const PLACES: readonly Place[] = [
  {
    id: "istanbul",
    country: "Türkiye",
    location: [41.01, 28.98],
    image: "/images/travel/istanbul.jpg",
    caption: "Istanbul",
    rotate: -4,
  },
  {
    id: "lisbon",
    country: "Portugal",
    location: [38.72, -9.14],
    image: "/images/travel/lisbon.jpg",
    caption: "Lisbon",
    rotate: 5,
  },
  {
    id: "kyoto",
    country: "Japan",
    location: [35.01, 135.77],
    image: "/images/travel/kyoto.jpg",
    caption: "Kyoto",
    rotate: -3,
  },
];
