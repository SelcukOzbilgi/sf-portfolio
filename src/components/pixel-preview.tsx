import { useEffect, useRef } from "react";

/*
 * the screenshot that appears beside a link on hover. it arrives as a handful
 * of big pixels and sharpens in a few quick steps, like the work thumbnails
 * on locomotive.ca: each step redraws the picture at a low resolution and
 * scales it up with smoothing off. if the page has a clip, the still is its
 * first frame, and the clip starts playing on the same canvas once it's sharp.
 */

// `open` goes false when the pointer leaves; the rest is kept, so the card
// fades out where it is instead of jumping away
// `video` is a short looping clip of the same page, played once it's sharp
export type Hover = {
  src: string;
  video?: string;
  rect: DOMRect;
  open: boolean;
} | null;

const WIDTH = 232;
const HEIGHT = Math.round((WIDTH * 10) / 16);
// how many pixels wide the picture is at each step, and how long each lasts
const STEPS = [5, 9, 16, 28, 52, 96];
const STEP_MS = 55;

// how far from the window's edges the card always stays
const MARGIN = 12;
// the card as drawn: the picture plus the white frame round it
const OUTER_H = HEIGHT + 8;

/** where the card sits for a link before any lean: centred above it when
    there's room, otherwise below it, and kept inside the window */
const place = (rect: DOMRect) => {
  const left = Math.max(
    MARGIN,
    Math.min(
      rect.left + rect.width / 2 - WIDTH / 2,
      window.innerWidth - WIDTH - MARGIN,
    ),
  );
  let top = rect.top - HEIGHT - MARGIN;
  if (top < MARGIN) top = rect.bottom + 8;
  return { left, top };
};

/*
 * keep the card near the pointer as it moves over the link: most of the way
 * to wherever the pointer is from the middle of the link, with a slight tilt.
 * the css eases it there quickly, so it trails the pointer only a touch.
 * the lean is the last thing that moves it, so it's the lean that's held
 * inside the window: on a wide screen there's room and it swings freely, on
 * a phone it leans only as far as the edge allows.
 */
export const follow = (e: React.PointerEvent<HTMLElement>) => {
  const card = document.querySelector<HTMLElement>(".preview");
  if (!card) return;
  const r = e.currentTarget.getBoundingClientRect();
  const cap = (n: number, lo: number, hi: number) =>
    Math.max(lo, Math.min(hi, n));
  // capped, so a long link doesn't swing it far
  let dx = cap((e.clientX - (r.left + r.width / 2)) * 0.85, -70, 70);
  let dy = cap((e.clientY - (r.top + r.height / 2)) * 0.8, -14, 14);
  // then kept inside the window, allowing for the corners the tilt swings out
  const { left, top } = place(r);
  const turn = Math.abs(dx * 0.035 * (Math.PI / 180));
  const spillX = ((Math.cos(turn) - 1) * WIDTH + Math.sin(turn) * OUTER_H) / 2;
  const spillY = ((Math.cos(turn) - 1) * OUTER_H + Math.sin(turn) * WIDTH) / 2;
  const room = (start: number, size: number, spill: number, view: number) => [
    MARGIN + spill - start,
    view - MARGIN - spill - size - start,
  ];
  const [minX, maxX] = room(left, WIDTH, spillX, window.innerWidth);
  const [minY, maxY] = room(top, OUTER_H, spillY, window.innerHeight);
  dx = minX > maxX ? 0 : cap(dx, minX, maxX);
  dy = minY > maxY ? 0 : cap(dy, minY, maxY);
  card.style.setProperty("--dx", `${dx.toFixed(1)}px`);
  card.style.setProperty("--dy", `${dy.toFixed(1)}px`);
  card.style.setProperty("--tilt", `${(dx * 0.035).toFixed(2)}deg`);
};

const cache = new Map<string, HTMLImageElement>();

const load = (src: string) => {
  let img = cache.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    cache.set(src, img);
  }
  return img;
};

/** fetch the screenshots ahead of time so the first hover isn't blank */
export const preload = (srcs: string[], videos: string[] = []) => {
  for (const src of srcs) load(src);
  for (const src of videos) loadClip(src);
};

// draw a picture (or the current frame of a clip) to fill a w-by-h box,
// cropping whatever overflows
const cover = (
  ctx: CanvasRenderingContext2D,
  pic: HTMLImageElement | HTMLVideoElement,
  w: number,
  h: number,
) => {
  const pw =
    pic instanceof HTMLVideoElement ? pic.videoWidth : pic.naturalWidth;
  const ph =
    pic instanceof HTMLVideoElement ? pic.videoHeight : pic.naturalHeight;
  const scale = Math.max(w / pw, h / ph);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(pic, (pw - sw) / 2, 0, sw, sh, 0, 0, w, h);
};

const clips = new Map<string, HTMLVideoElement>();

const loadClip = (src: string) => {
  let clip = clips.get(src);
  if (!clip) {
    clip = document.createElement("video");
    clip.muted = true;
    clip.loop = true;
    clip.playsInline = true;
    clip.preload = "auto";
    clip.src = src;
    clips.set(src, clip);
  }
  return clip;
};

export function PixelPreview({ hover }: { hover: Hover }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const src = hover?.src;
  const video = hover?.video;
  const open = hover?.open ?? false;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!src || !open || !canvas || !ctx) return;

    const img = load(src);
    const small = document.createElement("canvas");
    const smallCtx = small.getContext("2d");
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const clip = video && !reduced ? loadClip(video) : null;
    let timer: ReturnType<typeof setTimeout>;
    let raf = 0;
    let live = true;

    // once the still is sharp, run the clip over it from its first frame
    const roll = () => {
      if (!live || !clip) return;
      if (clip.readyState >= 2) cover(ctx, clip, canvas.width, canvas.height);
      raf = requestAnimationFrame(roll);
    };

    const draw = (step: number) => {
      if (!live) return;
      const w = canvas.width;
      const h = canvas.height;
      const across = STEPS[step];
      ctx.clearRect(0, 0, w, h);
      if (across === undefined || reduced || !smallCtx) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        cover(ctx, img, w, h);
        if (clip) {
          clip.currentTime = 0;
          clip.play().catch(() => {});
          roll();
        }
        return;
      }
      small.width = across;
      small.height = Math.max(1, Math.round((across * 10) / 16));
      cover(smallCtx, img, small.width, small.height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(small, 0, 0, w, h);
      timer = setTimeout(() => draw(step + 1), STEP_MS);
    };

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (img.complete && img.naturalWidth) draw(0);
    else img.addEventListener("load", () => draw(0), { once: true });

    return () => {
      live = false;
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      clip?.pause();
    };
  }, [src, video, open]);

  // above the link when there's room, otherwise below it (see place)
  const { left, top } = hover ? place(hover.rect) : { left: 0, top: 0 };

  return (
    <div
      className="preview"
      data-show={open ? "" : undefined}
      style={{ left, top, width: WIDTH }}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} width={WIDTH * 2} height={HEIGHT * 2} />
    </div>
  );
}

/**
 * the handlers that bring up the screenshot for a link, for pages that only
 * need the basics (the front page wires its own, in link()). a mouse brings
 * it up, as on the front page, and so does the keyboard: tabbing onto the
 * link shows it square over the link. escape puts it away, focus staying on
 * the link, until the pointer comes back or focus leaves and returns. a touch
 * doesn't bring it up, there's no hover
 */
export const peek = (
  setHover: React.Dispatch<React.SetStateAction<Hover>>,
  src: string,
) => {
  const close = () => setHover((h) => h && { ...h, open: false });
  return {
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType !== "mouse") return;
      follow(e);
      setHover({
        src,
        rect: e.currentTarget.getBoundingClientRect(),
        open: true,
      });
    },
    onPointerMove: follow,
    onPointerLeave: close,
    onFocus: (e: React.FocusEvent<HTMLElement>) => {
      // only the keyboard's focus: a click focuses the link too
      if (!e.currentTarget.matches(":focus-visible")) return;
      const card = document.querySelector<HTMLElement>(".preview");
      for (const prop of ["--dx", "--dy", "--tilt"]) {
        card?.style.removeProperty(prop);
      }
      setHover({
        src,
        rect: e.currentTarget.getBoundingClientRect(),
        open: true,
      });
    },
    onBlur: close,
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key === "Escape") close();
    },
  };
};
