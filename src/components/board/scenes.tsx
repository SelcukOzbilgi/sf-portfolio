import type { Pinned } from "@/content/board";

/*
 * the board's photos: the webp files in public/board/photos/ (see
 * content/board.ts). nothing is fetched with the life page; the files are
 * asked for when someone reaches for the folder (or opens the board), so by
 * the time the cards come out of it they're usually ready. until a photo
 * has arrived its card shows the photo's two colours, not a blank.
 */

/** the file's own size, by shape (the card shows it at about half) */
const SIZE: Record<Pinned["shape"], [number, number]> = {
  landscape: [480, 360],
  portrait: [360, 480],
  square: [420, 420],
};

// the photos already asked for, kept so they aren't dropped before they load
const asked = new Map<string, HTMLImageElement>();

/** fetch (and decode) every photo, once; cheap to call again */
export function preloadPhotos(pins: readonly Pinned[]) {
  for (const pin of pins) {
    if (asked.has(pin.image)) continue;
    const img = new Image();
    img.decoding = "async";
    img.src = pin.image;
    asked.set(pin.image, img);
    // a photo that won't decode just shows its colours on the card
    img.decode().catch(() => {});
  }
}

/** a card's photo, over its two colours while it loads */
export function PhotoFill({ pin }: { pin: Pinned }) {
  const [width, height] = SIZE[pin.shape];
  return (
    // biome-ignore lint/performance/noImgElement: a file from public/, already the right size for the card
    <img
      src={pin.image}
      alt={pin.alt}
      width={width}
      height={height}
      loading="eager"
      decoding="async"
      draggable={false}
      style={{
        background: `linear-gradient(${pin.tint[0]}, ${pin.tint[1]})`,
      }}
    />
  );
}
