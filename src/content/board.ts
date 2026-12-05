/*
 * the board on the life page (components/board): photos pinned up and tied
 * together with string. each one can carry a song, which plays when the
 * photo is dropped in the middle of the board (or pressed).
 *
 * to add a photo, put the file in public/board/ and set `image` to its path
 * ("/board/ferry.jpg"); until then the card shows a soft made-up `scene`
 * instead. `shape` is how the photo is cut: portrait, landscape or square.
 * to add a song, put the audio file in public/board/ too and set `song.src`
 * ("/board/ferry.mp3"); a song with no `src` says "song coming soon". files
 * are only fetched when someone plays the photo, never with the page.
 *
 * TODO(efe): every entry below is a sample: the captions are made up and
 * there are no photos or songs yet. replace them with your own.
 */

/** the stand-in pictures (see components/board/scenes) */
export type Scene =
  | "sea"
  | "cat"
  | "tea"
  | "ferry"
  | "hills"
  | "laptop"
  | "moon"
  | "tree"
  | "bike"
  | "book";

export type Song = {
  title: string;
  artist: string;
  /** an audio file under public/, e.g. "/board/ferry.mp3" */
  src?: string;
};

export type Pinned = {
  id: string;
  /** a photo under public/, e.g. "/board/ferry.jpg"; the scene until then */
  image?: string;
  /** how the photo is cut */
  shape: "portrait" | "landscape" | "square";
  /** what the stand-in shows while there's no photo */
  scene: Scene;
  /** the stand-in's sky, top to bottom */
  tint: [string, string];
  /** a word or two under the photo */
  caption: string;
  song?: Song;
  /** a made-up entry, so it's easy to find and replace */
  sample?: boolean;
};

const S = (
  id: string,
  scene: Scene,
  shape: Pinned["shape"],
  tint: [string, string],
  caption: string,
): Pinned => ({ id, scene, shape, tint, caption, sample: true });

export const BOARD: readonly Pinned[] = [
  // TODO(efe): samples. each wants a photo (`image`), its caption and its
  // song (`song: { title, artist, src }`); write them out as plain objects
  S("sea", "sea", "landscape", ["#9cc2f0", "#f3d9c6"], "bosphorus, early"),
  S("cat", "cat", "portrait", ["#e9d6c4", "#b99a83"], "she chose me"),
  S("tea", "tea", "square", ["#f1c7a8", "#b86a45"], "çay, always"),
  S("ferry", "ferry", "landscape", ["#b7cde0", "#5f7f99"], "the ferry over"),
  S("hills", "hills", "portrait", ["#bcd6ef", "#6f9a6a"], "up north"),
  S("laptop", "laptop", "square", ["#2d3140", "#55607a"], "3 am, building"),
  S("moon", "moon", "landscape", ["#1f2740", "#5a5e83"], "the city at night"),
  S("tree", "tree", "portrait", ["#d7ecc8", "#7aa56b"], "the tree outside"),
  S("bike", "bike", "square", ["#f4e3b5", "#d49b57"], "the long way round"),
  S("book", "book", "portrait", ["#efd9d6", "#a9736e"], "one I keep rereading"),
];
