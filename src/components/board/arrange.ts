import type { Pinned } from "@/content/board";

/*
 * where the board's photos go, worked out once for the room the board has:
 * round an oval about the record in the middle, then nudged apart until no
 * photo (with its caption under it) touches another or the record. the same
 * room always gives the same board.
 *
 * the strings are worked out here too: each photo to its neighbours round
 * the oval (so they never cross), and the photo nearest the record's left,
 * right and top tied to it (below it are the words).
 */

/** where a card sits: 0–1 across and down the room it has, and its tilt */
export type Spot = { fx: number; fy: number; r: number };
export type Layout = Record<string, Spot>;
/**
 * where photos were put by hand, by id: each one's middle, 0–1 across and
 * down the whole sheet (so a resize keeps it in the same part of it). not
 * kept to the room the board has: it can be over the header, or partly off
 * the sheet (motion.ts keeps enough of it on)
 */
export type Places = Record<string, { x: number; y: number }>;

/** one end of a string: a photo (by its place in the list) or the record */
export type End = number | "zone";
export type Tie = readonly [End, End];

// how big each photo is on a full-size board, by its shape; which of the
// sizes a photo gets goes round with its place in the list
const SIZES: Record<Pinned["shape"], [number, number][]> = {
  portrait: [
    [130, 168],
    [150, 194],
  ],
  landscape: [
    [176, 132],
    [204, 153],
  ],
  square: [
    [150, 150],
    [180, 180],
  ],
};

/** the turntable's height on a full-size board (its wooden plinth) */
const ZONE = 232;
/** and how much wider than tall it is (public/board/deck-base.webp) */
export const DECK_ASPECT = 1.2354;
/** the frame sits this far above the middle, for the words under it */
export const ZONE_LIFT = 30;
/** what's under the frame: the hint, or what's playing */
export const UNDER = 70;
/** how wide that is */
export const UNDER_W = 248;
/** a caption's line under its photo */
export const CAPTION = 22;
/** how wide a caption gets on a phone before it wraps (board.css) */
const NARROW_CAPTION = 88;
/** the narrowest rooms (a phone under 360px) */
const TINY_ROOM = 320;
/** below this, a board that can't fit stops shrinking (but a tiny room's
 * may go on, see scaleFor) */
const MIN_SCALE = 0.26;
const TINY_MIN_SCALE = 0.16;

export function sizeOf(pin: Pinned, i: number): [number, number] {
  const sizes = SIZES[pin.shape];
  return sizes[i % sizes.length];
}

/** how wide a caption is, near enough (it's set in italic, 11–13px) */
const captionWidth = (pin: Pinned, k: number) =>
  pin.caption.length * Math.min(13, Math.max(11, 13 * k)) * 0.53 + 10;

/** how far the whole board is scaled for a room this size: a first guess
 * from how much room there is, then smaller until nothing touches */
export function scaleFor(w: number, h: number, pins: readonly Pinned[]) {
  const area = pins.reduce((t, pin, i) => {
    const [a, b] = sizeOf(pin, i);
    return t + a * b;
  }, 0);
  // photos cover about a quarter of the room the record leaves
  const fit = (room: number) =>
    Math.min(1, Math.max(0.26, Math.sqrt((0.27 * room) / area)));
  const z = zoneSize(fit(w * h));
  const record = Math.max(z * 1.3, underWidth(w)) * (z + UNDER);
  let k = fit(Math.max(w * h * 0.5, w * h - record));
  for (let tries = 0; tries < 9 && k > MIN_SCALE; tries++) {
    if (solve(w, h, k, pins).touching === 0) break;
    k *= 0.94;
  }
  k = Math.max(MIN_SCALE, k);
  // a tiny phone: if even packed close (see solve) it doesn't fit, the
  // photos get smaller, a little at a time, until it does (round 8t)
  if (w < TINY_ROOM) {
    while (k > TINY_MIN_SCALE && settle(w, h, k, pins).touching > 0) k *= 0.98;
  }
  return Math.max(TINY_MIN_SCALE, k);
}

export const zoneSize = (k: number) => Math.round(Math.max(112, ZONE * k));
export const underWidth = (w: number) =>
  Math.round(Math.min(UNDER_W, w * 0.62));

/** the box round the turntable and what's under it, in room pixels */
export function zoneBox(w: number, h: number, k: number) {
  const z = zoneSize(k);
  const cx = w / 2;
  const cy = h / 2 - ZONE_LIFT;
  // (landscape, but inside the z * 1.3 that scaleFor and isNarrow allow)
  const half = Math.max((z * DECK_ASPECT) / 2, underWidth(w) / 2);
  return {
    cx,
    cy,
    z,
    l: cx - half,
    r: cx + half,
    t: cy - z / 2,
    b: cy + z / 2 + UNDER,
  };
}

/** too narrow for photos beside the record (and what's under it) */
export const isNarrow = (w: number, h: number, k: number) =>
  w < h && (w - Math.max(zoneSize(k) * 1.3, underWidth(w))) / 2 < 150 * k + 30;

/** a little give in each photo's tilt, the same every time */
const wobble = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x) - 0.5; // -0.5 to 0.5
};

/** where card i's middle goes for a spot, in room pixels */
export function placeOf(
  spot: Spot,
  w: number,
  h: number,
  cw: number,
  ch: number,
): [number, number] {
  return [
    spot.fx * Math.max(0, w - cw) + cw / 2,
    spot.fy * Math.max(0, h - ch - CAPTION) + ch / 2,
  ];
}

/** and back: the spot for a card whose middle is at x, y */
export function spotAt(
  x: number,
  y: number,
  w: number,
  h: number,
  cw: number,
  ch: number,
): { fx: number; fy: number } {
  const c = (v: number) => Math.min(1, Math.max(0, v));
  return {
    fx: c((x - cw / 2) / Math.max(1, w - cw)),
    fy: c((y - ch / 2) / Math.max(1, h - ch - CAPTION)),
  };
}

/** the photos round the record, nothing touching (if there's room) */
export function arrange(
  w: number,
  h: number,
  k: number,
  pins: readonly Pinned[],
): Layout {
  return settle(w, h, k, pins).layout;
}

/** the board as usual; and on a phone where that leaves photos touching,
 * packed closer instead (round 8t) */
function settle(w: number, h: number, k: number, pins: readonly Pinned[]) {
  const loose = solve(w, h, k, pins);
  if (loose.touching === 0 || !isNarrow(w, h, k)) return loose;
  return solve(w, h, k, pins, true);
}

/** each photo's tilt, the same every time */
const tiltOf = (i: number) => Math.round(wobble(i + 61) * 9 * 10) / 10;

/**
 * packed close, on a phone: each card's box is the tilted photo and its
 * tilted caption, 5px apart, and clear of what's under the record (the hint,
 * or the player, which reaches 65px under its top) by 4px. the caption's
 * width is a guess from its length (a few px either way) and it's taken to
 * wrap onto two lines at most: a much longer caption needs a look here
 */
function closeBox(pin: Pinned, i: number, k: number) {
  const [a, b] = sizeOf(pin, i);
  const cw = a * k;
  const ch = b * k;
  const font = Math.min(13, Math.max(11, 13 * k));
  const words = pin.caption.length * font * 0.51 + 2;
  const lines = words > NARROW_CAPTION ? 2 : 1;
  const capW = Math.min(words, NARROW_CAPTION);
  const capH = lines * font * 1.2 + 2;
  const l = -cw / 2;
  // the photo's corners and its caption's (6px under it, 3px in)
  const pts = [
    [l, -ch / 2],
    [cw / 2, -ch / 2],
    [l, ch / 2],
    [cw / 2, ch / 2],
    [l + 3, ch / 2 + 6 + capH],
    [l + 3 + capW, ch / 2 + 6 + capH],
    [l + 3 + capW, ch / 2 + 6],
  ];
  const t = (tiltOf(i) * Math.PI) / 180;
  const xs = pts.map(([x, y]) => x * Math.cos(t) - y * Math.sin(t));
  const ys = pts.map(([x, y]) => x * Math.sin(t) + y * Math.cos(t));
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);
  return {
    cw,
    ch,
    hw: (right - left) / 2,
    hh: (bottom - top) / 2,
    dx: (right + left) / 2,
    dy: (bottom + top) / 2,
    x: 0,
    y: 0,
    ox: 0,
    oy: 0,
  };
}

/** how far under the record's box the player reaches, and 4px more */
const UNDER_CLEAR = 13;

function solve(
  w: number,
  h: number,
  k: number,
  pins: readonly Pinned[],
  close = false,
) {
  const n = pins.length;
  const gap = close ? 5 : Math.max(12, 20 * k);
  const zone = zoneBox(w, h, k);
  // each card as a box (its middle, half its size), caption included and a
  // little room for its tilt
  // on a phone a long caption wraps onto a second line (board.css)
  const narrow = isNarrow(w, h, k);
  const box = pins.map((pin, i) => {
    if (close) return closeBox(pin, i, k);
    const [a, b] = sizeOf(pin, i);
    const cw = a * k;
    const ch = b * k;
    // a long caption can be wider than its photo
    const cap = captionWidth(pin, k);
    const wraps = narrow && cap > NARROW_CAPTION;
    const tilt = narrow ? 3 : 6; // room for its tilt
    if (!narrow) {
      const hw = Math.max(cw, cap) / 2 + tilt;
      const hh = (ch + CAPTION) / 2 + tilt;
      return {
        cw,
        ch,
        hw,
        hh,
        dx: 0,
        dy: CAPTION / 2,
        x: 0,
        y: 0,
        ox: 0,
        oy: 0,
      };
    }
    // on a phone every pixel counts: the box is exactly the photo and its
    // caption, which starts at the photo's left edge (board.css) and may
    // run on past its right one, and wraps onto a second line
    const left = -cw / 2 - tilt;
    const right =
      Math.max(cw / 2, -cw / 2 + 3 + Math.min(cap, NARROW_CAPTION)) + tilt;
    const top = -ch / 2 - tilt;
    const bottom = ch / 2 + CAPTION + (wraps ? 12 : 0) + tilt;
    return {
      cw,
      ch,
      hw: (right - left) / 2,
      hh: (bottom - top) / 2,
      // from the photo's middle to the box's
      dx: (right + left) / 2,
      dy: (bottom + top) / 2,
      x: 0,
      y: 0,
      ox: 0,
      oy: 0,
    };
  });
  const maxW = Math.max(...box.map((b) => b.hw));
  const maxH = Math.max(...box.map((b) => b.hh));
  const rx = Math.max(0, w / 2 - maxW);
  const ry = Math.max(0, h / 2 - maxH);
  // with no room beside the record (a phone), half go above it and half
  // below, in rows of two and three
  const half = Math.ceil(n / 2);
  // packed close, the tallest go above the record (there's more room
  // there: the words under it take some of below), tallest in the rows of
  // two; each row in the list's order
  const rank = [...box.keys()].sort((p, q) => box[q].hh - box[p].hh || p - q);
  const slot = box.map((_, i) => (close ? rank.indexOf(i) : i));
  const rowOf = (s: number) => {
    const j = s < half ? s : s - half;
    return [s < half, j < 2 ? 0 : 1] as const;
  };
  box.forEach((b, i) => {
    if (narrow) {
      const [top, row] = rowOf(slot[i]);
      const cols = row ? 3 : 2;
      const col = box
        .map((_, m) => m)
        .filter((m) => {
          const [t2, r2] = rowOf(slot[m]);
          return t2 === top && r2 === row;
        })
        .indexOf(i);
      const y0 = top ? 0 : zone.b;
      const y1 = top ? zone.t : h;
      b.ox = (w * (col * 2 + 1)) / (cols * 2);
      b.oy = y0 + (y1 - y0) * (top ? [0.3, 0.75][row] : [0.25, 0.7][row]);
    } else {
      // evenly round the oval, starting top left and going clockwise
      const a = -Math.PI * 0.78 + (i / n) * Math.PI * 2;
      b.ox = w / 2 + Math.cos(a) * rx;
      b.oy = h / 2 + Math.sin(a) * ry;
    }
    b.x = b.ox;
    b.y = b.oy;
  });

  // (on a phone, all of it inside; elsewhere a tilted corner may poke out)
  const slack = narrow ? 0 : 6;
  const keepIn = (b: (typeof box)[number]) => {
    b.x = Math.min(w - b.hw + slack, Math.max(b.hw - slack, b.x));
    b.y = Math.min(h - b.hh + slack, Math.max(b.hh - slack, b.y));
  };

  for (let round = 0; round < 600; round++) {
    let moved = 0;
    for (let i = 0; i < n; i++) {
      const p = box[i];
      // a gentle pull back to its place on the oval keeps the board even
      p.x += (p.ox - p.x) * 0.004;
      p.y += (p.oy - p.y) * 0.004;
      for (let j = i + 1; j < n; j++) {
        const q = box[j];
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const ox = p.hw + q.hw + gap - Math.abs(dx);
        const oy = p.hh + q.hh + gap - Math.abs(dy);
        if (ox <= 0 || oy <= 0) continue;
        moved += 1;
        if (ox < oy) {
          const s = (dx >= 0 ? 1 : -1) * (ox / 2 + 0.5);
          p.x -= s;
          q.x += s;
        } else {
          const s = (dy >= 0 ? 1 : -1) * (oy / 2 + 0.5);
          p.y -= s;
          q.y += s;
        }
      }
      // out of the record's way, all of it (packed close on a phone: never
      // beside it, the player under it is wider)
      const l = close ? -Infinity : zone.l - gap - p.hw;
      const r = close ? Infinity : zone.r + gap + p.hw;
      const t = zone.t - gap - p.hh;
      const bot = zone.b + (close ? UNDER_CLEAR : gap) + p.hh;
      if (p.x > l && p.x < r && p.y > t && p.y < bot) {
        moved += 1;
        // the shortest way out that still leaves it inside the room
        const ways = [
          [p.x - l, -1, 0, l >= p.hw - 6],
          [r - p.x, 1, 0, r <= w - p.hw + 6],
          [p.y - t, 0, -1, t >= p.hh - 6],
          [bot - p.y, 0, 1, bot <= h - p.hh + 6],
        ] as const;
        const fits = ways.filter((u) => u[3]);
        const out = [...(fits.length ? fits : ways)].sort(
          (u, v) => u[0] - v[0],
        )[0];
        p.x += out[1] * (out[0] + 0.5);
        p.y += out[2] * (out[0] + 0.5);
      }
      keepIn(p);
    }
    if (!moved && round > 40) break;
  }

  // whatever still touches (when there wasn't room); packed close, closer
  // than 4px counts, and so does over the edge of the room
  let touching = 0;
  const near = close ? 3.9 : -4;
  for (let i = 0; i < n; i++) {
    const p = box[i];
    for (let j = i + 1; j < n; j++) {
      const q = box[j];
      if (
        Math.abs(q.x - p.x) < p.hw + q.hw + near &&
        Math.abs(q.y - p.y) < p.hh + q.hh + near
      )
        touching += 1;
    }
    if (close) {
      if (
        (p.y + p.hh > zone.t - 4 && p.y - p.hh < zone.b + UNDER_CLEAR - 0.5) ||
        p.x - p.hw < -0.5 ||
        p.x + p.hw > w + 0.5 ||
        p.y - p.hh < -0.5 ||
        p.y + p.hh > h + 0.5
      )
        touching += 1;
    } else if (
      p.x + p.hw > zone.l + 4 &&
      p.x - p.hw < zone.r - 4 &&
      p.y + p.hh > zone.t + 4 &&
      p.y - p.hh < zone.b - 4
    )
      touching += 1;
  }

  const out: Layout = {};
  pins.forEach((pin, i) => {
    const b = box[i];
    // the box is the card with its caption under it
    const { fx, fy } = spotAt(b.x - b.dx, b.y - b.dy, w, h, b.cw, b.ch);
    out[pin.id] = { fx, fy, r: tiltOf(i) };
  });
  return { layout: out, touching };
}

/**
 * the strings for a board laid out like this: round the oval from each
 * photo to the next (by where they are, so neighbours), and the photo
 * nearest the record's left, right and top to the record
 */
export function tiesFor(
  centres: readonly [number, number][],
  w: number,
  h: number,
  narrow: boolean,
) {
  const n = centres.length;
  const angle = (i: number) =>
    Math.atan2(centres[i][1] - (h / 2 - ZONE_LIFT), centres[i][0] - w / 2);
  const round = [...centres.keys()].sort((a, b) => angle(a) - angle(b));
  const ties: Tie[] = round.map((a, i) => [a, round[(i + 1) % n]] as const);
  const taken = new Set<number>();
  // (on a phone, just the one from above)
  const sides = narrow ? [-Math.PI / 2] : [Math.PI, 0, -Math.PI / 2];
  for (const side of sides) {
    let best = -1;
    let off = Number.POSITIVE_INFINITY;
    for (let i = 0; i < n; i++) {
      if (taken.has(i)) continue;
      const d = Math.abs(
        Math.atan2(Math.sin(angle(i) - side), Math.cos(angle(i) - side)),
      );
      if (d < off) {
        off = d;
        best = i;
      }
    }
    if (best >= 0) {
      taken.add(best);
      ties.push(["zone", best]);
    }
  }
  return ties;
}

/** how tall what's playing is (board.css: the song; round 8z, no credit
 * row under it), with the song and who it's by on one line or (where
 * there's room) on two; and how far under the record's box it starts */
export const TICKET_H = 47;
export const TICKET_TALL = 51.5;
const TICKET_TOP = 14 - ZONE_LIFT;

/**
 * how wide what's playing can be under the record without reaching a photo
 * or its caption (4px clear), with the photos where the board puts them
 * (round 8w: as wide as there's room for, never moving a photo for it).
 * each photo's box is the tilted photo and its tilted caption, on one line
 * or (a phone) wrapped, whichever reaches further
 */
export function ticketRoom(
  w: number,
  h: number,
  k: number,
  pins: readonly Pinned[],
  layout: Layout,
  tall = TICKET_H,
) {
  const z = zoneSize(k);
  const cx = w / 2;
  const top = h / 2 + TICKET_TOP + z / 2;
  const bottom = top + tall;
  let half = w / 2;
  pins.forEach((pin, i) => {
    const spot = layout[pin.id];
    if (!spot) return;
    const [a, b] = sizeOf(pin, i);
    const cw = a * k;
    const ch = b * k;
    const [x, y] = placeOf(spot, w, h, cw, ch);
    const font = Math.min(13, Math.max(11, 13 * k));
    const words = pin.caption.length * font * 0.53 + 2;
    const pts = [
      [-cw / 2, -ch / 2],
      [cw / 2, -ch / 2],
      [-cw / 2, ch / 2],
      [cw / 2, ch / 2],
      // one line, or two at most at a phone's caption width
      [-cw / 2 + 3 + words, ch / 2 + 6 + font * 1.2 + 2],
      [-cw / 2 + 3, ch / 2 + 6 + font * 2.4 + 2],
      [-cw / 2 + 3 + NARROW_CAPTION, ch / 2 + 6 + font * 2.4 + 2],
    ];
    const t = (spot.r * Math.PI) / 180;
    const xs = pts.map(([px, py]) => x + px * Math.cos(t) - py * Math.sin(t));
    const ys = pts.map(([px, py]) => y + px * Math.sin(t) + py * Math.cos(t));
    const l = Math.min(...xs);
    const r = Math.max(...xs);
    if (Math.max(...ys) <= top - 4 || Math.min(...ys) >= bottom + 4) return;
    // (one right under it: no width helps; the narrowest is kept)
    half = Math.min(half, l > cx ? l - cx - 4 : r < cx ? cx - r - 4 : 0);
  });
  return Math.max(0, Math.floor(half * 2));
}
