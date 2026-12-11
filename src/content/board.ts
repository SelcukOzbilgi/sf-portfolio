/*
 * the board on the life page (components/board): photos pinned up and tied
 * together with string. each one can carry a song, which plays when the
 * photo is dropped in the middle of the board (or pressed).
 *
 * each photo is a webp in public/board/photos/, named after its id
 * ("/board/photos/ferry.webp"), about twice the size it's shown at (480px
 * on the long side; 420px for a square). `shape` is how it's cut: portrait
 * (3:4), landscape (4:3) or square, and the file has that shape exactly.
 * `alt` says what's in it, for anyone who can't see it. the first three
 * also peek out of the folder on the life page, from smaller crops beside
 * them ("/board/photos/<id>-peek.webp", see board/index.tsx).
 * songs: each one is Apple's own 30-second preview, played straight from
 * Apple (`previewUrl`), with a "Listen on Apple Music" link (`appleUrl`)
 * and the cover (`artwork`). Apple can move a preview, so those three are
 * filled in from `appleTrackId` by `node scripts/apple-previews.mjs` (run it
 * again if a song stops playing; `--search "title artist"` finds an id).
 * `file` is a fallback if the preview won't play: an mp3 in public/music/,
 * which git ignores (other people's songs never go in the public repo), at
 * NEXT_PUBLIC_MUSIC_BASE + "/" + file ("/music" when that isn't set). a
 * photo with no `song` says "song coming soon". nothing is fetched until
 * someone plays the photo.
 *
 * TODO(efe): the captions are still samples. replace them with your own.
 */

export type Song = {
  title: string;
  artist: string;
  /** the track on Apple's store; the next three come from it (see above) */
  appleTrackId?: number;
  /** Apple's 30-second preview */
  previewUrl?: string;
  /** the song on Apple Music */
  appleUrl?: string;
  /** its cover, 300px */
  artwork?: string;
  /** a local mp3 to fall back on, in the music folder, e.g. "ferry.mp3" */
  file?: string;
};

/** where a song can be played from, in the order to try them */
export const songSources = (song: Song) =>
  [
    song.previewUrl,
    song.file
      ? `${process.env.NEXT_PUBLIC_MUSIC_BASE ?? "/music"}/${song.file}`
      : undefined,
  ].filter((src): src is string => !!src);

export type Pinned = {
  id: string;
  /** the photo, under public/, e.g. "/board/photos/ferry.webp" */
  image: string;
  /** what's in the photo, in a few words (not the caption again) */
  alt: string;
  /** how the photo is cut */
  shape: "portrait" | "landscape" | "square";
  /** two of its colours, top to bottom: behind it while it loads */
  tint: [string, string];
  /** a word or two under the photo */
  caption: string;
  song?: Song;
  /** a made-up entry, so it's easy to find and replace */
  sample?: boolean;
};

const S = (
  id: string,
  shape: Pinned["shape"],
  tint: [string, string],
  caption: string,
  alt: string,
  song: Song,
): Pinned => ({
  id,
  image: `/board/photos/${id}.webp`,
  alt,
  shape,
  tint,
  caption,
  song,
  sample: true,
});

/** a song by its Apple track; the addresses are filled in by the script */
const apple = (
  id: string,
  title: string,
  artist: string,
  appleTrackId: number,
  urls: Pick<Song, "previewUrl" | "appleUrl" | "artwork">,
): Song => ({ title, artist, appleTrackId, ...urls, file: `${id}.mp3` });

export const BOARD: readonly Pinned[] = [
  // TODO(efe): the captions are samples; the songs are picked (Apple
  // previews), change any you like
  S(
    "sea",
    "landscape",
    ["#9cc2f0", "#f3d9c6"],
    "bosphorus, early",
    "Sunrise over calm water, gulls above, a far shore in haze",
    apple("sea", "Beyond the Sea", "Bobby Darin", 30393096, {
      previewUrl:
        "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/7c/7c/e6/7c7ce6a4-c5b1-4477-2d8f-a33d8215a8f3/mzaf_11664177119952105458.plus.aac.p.m4a",
      appleUrl:
        "https://music.apple.com/us/album/beyond-the-sea/30393091?i=30393096&uo=4",
      artwork:
        "https://is1-ssl.mzstatic.com/image/thumb/Music/y2004/m11/d17/h18/s06.tysgshrt.jpg/300x300bb.jpg",
    }),
  ),
  S(
    "cat",
    "portrait",
    ["#e9d6c4", "#b99a83"],
    "she chose me",
    "A ginger and white cat sitting on a stone doorstep",
    apple("cat", "Stray Cat Strut", "Stray Cats", 1443118263, {
      previewUrl:
        "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/d9/0f/05/d90f0576-78bf-fb1c-1e8d-ae96bd350c36/mzaf_5043621830812086035.plus.aac.p.m4a",
      appleUrl:
        "https://music.apple.com/us/album/stray-cat-strut/1443118047?i=1443118263&uo=4",
      artwork:
        "https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/b7/5e/1b/b75e1b45-bee4-40ae-e82e-3eabedb8e0cf/00602537813889.rgb.jpg/300x300bb.jpg",
    }),
  ),
  S(
    "tea",
    "square",
    ["#f1c7a8", "#b86a45"],
    "çay, always",
    "A tulip glass of tea on a saucer, a mosque across the water",
    apple("tea", "Tea for the Tillerman", "Cat Stevens", 1535561414, {
      previewUrl:
        "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/22/39/77/223977fb-0d0d-2706-d374-7f74fefc9dd7/mzaf_913837432932506787.plus.aac.p.m4a",
      appleUrl:
        "https://music.apple.com/us/album/tea-for-the-tillerman/1535560790?i=1535561414&uo=4",
      artwork:
        "https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/fc/e6/a9/fce6a952-aa1b-4c75-50d5-da7716d1bd5c/20UMGIM86272.rgb.jpg/300x300bb.jpg",
    }),
  ),
  S(
    "ferry",
    "landscape",
    ["#b7cde0", "#5f7f99"],
    "the ferry over",
    "A white ferry seen from a boat's stern, gulls and a mosque behind",
    apple("ferry", "İstanbul İstanbul Olalı", "Sezen Aksu", 1834670102, {
      previewUrl:
        "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/fb/b3/17/fbb317c3-7c5c-9209-5733-a3d734fbaeef/mzaf_5147104864757054777.plus.aac.p.m4a",
      appleUrl:
        "https://music.apple.com/us/album/istanbul-istanbul-olali/1834669960?i=1834670102&uo=4",
      artwork:
        "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/ae/d6/1c/aed61c3c-a050-b68e-3005-462884fda16f/25UMGIM92858.rgb.jpg/300x300bb.jpg",
    }),
  ),
  S(
    "hills",
    "portrait",
    ["#bcd6ef", "#6f9a6a"],
    "up north",
    "Misty green hills with tea terraces and a few red roofs",
    apple(
      "hills",
      "Running Up That Hill (A Deal with God)",
      "Kate Bush",
      1675375090,
      {
        previewUrl:
          "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/9d/b4/87/9db487bc-9aa6-390d-911d-7e234bc227f0/mzaf_571823162673168934.plus.aac.p.m4a",
        appleUrl:
          "https://music.apple.com/us/album/running-up-that-hill-a-deal-with-god/1675375084?i=1675375090&uo=4",
        artwork:
          "https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/2c/3e/c9/2c3ec991-0f6e-bec3-7eff-750f50c5b3a6/cover.jpg/300x300bb.jpg",
      },
    ),
  ),
  S(
    "laptop",
    "square",
    ["#2d3140", "#55607a"],
    "3 am, building",
    "A laptop glowing on a dark desk, tea and a lamp, city lights outside",
    apple(
      "laptop",
      "Harder, Better, Faster, Stronger",
      "Daft Punk",
      697195787,
      {
        previewUrl:
          "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/8d/a4/4e/8da44e8f-9705-6182-686c-332714c54671/mzaf_17406318046701183138.plus.aac.p.m4a",
        appleUrl:
          "https://music.apple.com/us/album/harder-better-faster-stronger/697194953?i=697195787&uo=4",
        artwork:
          "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/fd/4a/77/fd4a77db-0ebc-d043-41a2-f32fa1bb0fb4/dj.qrikkdwj.jpg/300x300bb.jpg",
      },
    ),
  ),
  S(
    "moon",
    "landscape",
    ["#1f2740", "#5a5e83"],
    "the city at night",
    "A full moon over a lit mosque on the hill, lights on the water",
    apple("moon", "Fly Me to the Moon", "Frank Sinatra", 1440858129, {
      previewUrl:
        "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/88/30/08/8830086e-a020-d902-6c9f-90dfeec6e1d4/mzaf_14335189078733210073.plus.aac.p.m4a",
      appleUrl:
        "https://music.apple.com/us/album/fly-me-to-the-moon-feat-count-basie-and-his-orchestra/1440858119?i=1440858129&uo=4",
      artwork:
        "https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/3a/37/1a/3a371a7e-33fe-85db-0616-0c57ef26fb42/13UAEIM06265.rgb.jpg/300x300bb.jpg",
    }),
  ),
  S(
    "tree",
    "portrait",
    ["#d7ecc8", "#7aa56b"],
    "the tree outside",
    "A big plane tree in late sun on a cobbled street",
    apple("tree", "Dönence", "Barış Manço", 1768312601, {
      previewUrl:
        "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/d6/9d/34/d69d34fa-9459-c24c-0501-a2c416d0d3ec/mzaf_7395857102706606708.plus.aac.p.m4a",
      appleUrl:
        "https://music.apple.com/us/album/d%C3%B6nence/1768311894?i=1768312601&uo=4",
      artwork:
        "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/60/dc/6e/60dc6ee6-d097-bbfb-fd4c-78522ba290e3/cover.jpg/300x300bb.jpg",
    }),
  ),
  S(
    "bike",
    "square",
    ["#f4e3b5", "#d49b57"],
    "the long way round",
    "An old bicycle with a basket against the sea wall of a promenade",
    apple("bike", "Bicycle Race", "Queen", 6781076107, {
      previewUrl:
        "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/03/b6/67/03b667aa-241d-955b-d598-24fd77bd5496/mzaf_14899006985107757586.plus.aac.p.m4a",
      appleUrl:
        "https://music.apple.com/us/album/bicycle-race/6781076099?i=6781076107&uo=4",
      artwork:
        "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/b0/28/a7/b028a7a4-9e6f-62fb-bce2-103a633449a9/602527717678.jpg/300x300bb.jpg",
    }),
  ),
  S(
    "book",
    "portrait",
    ["#efd9d6", "#a9736e"],
    "one I keep rereading",
    "An open book and a glass of tea on a windowsill, rooftops in the rain",
    apple("book", "Paperback Writer", "The Beatles", 1441134100, {
      previewUrl:
        "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/63/4e/d5/634ed513-d8ea-9eab-a3db-e9ecb9bae625/mzaf_656866617124012419.plus.aac.p.m4a",
      appleUrl:
        "https://music.apple.com/us/album/paperback-writer/1441133181?i=1441134100&uo=4",
      artwork:
        "https://is1-ssl.mzstatic.com/image/thumb/Music114/v4/01/69/02/01690216-48fc-1c54-b1de-48170d16b1c3/00602567725268.rgb.jpg/300x300bb.jpg",
    }),
  ),
];
