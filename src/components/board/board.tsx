import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { PhotoFill } from "@/components/board/scenes";
import { BOARD, type Pinned } from "@/content/board";

/*
 * the board itself, inside the dialog (see board/index.tsx): photos round
 * an empty frame in the middle, tied together with string. drag a photo
 * onto the frame (or just press it) and the frame shows it and its song
 * plays; the photo itself slips back to its place, out of sight, and its
 * strings run to the frame instead. take it out (the little cross on the
 * frame), or put another one in, and the song fades out.
 *
 * while a photo is dragged nothing goes through react: its place is
 * written straight onto it (css eases it there) and the strings are
 * redrawn every frame from where the cards actually are on screen. the new
 * place is handed up when it's let go.
 */

/** where a card sits: 0–1 across and down the room the board has for it */
export type Spot = { fx: number; fy: number; r: number };
export type Layout = Record<string, Spot>;

const DRAG_PX = 5; // moved further than this and it's a drag, not a press
const NUDGE_PX = 12; // an arrow key; with shift, four times as far
const FADE_MS = 600;
const FRAME = "frame";
const FRAME_TOP = "frame-top"; // the frame's top edge, over from the photo
type From = number | typeof FRAME;
type End = From | typeof FRAME_TOP;

// how big each photo is on a full-size board, by its shape; which of the
// sizes a photo gets goes round with its place in the list
const SIZES: Record<Pinned["shape"], [number, number][]> = {
  portrait: [
    [125, 160],
    [160, 205],
    [180, 220],
  ],
  landscape: [
    [165, 125],
    [215, 175],
  ],
  square: [
    [145, 145],
    [195, 195],
    [225, 225],
  ],
};

// the strings: each photo to the next one round the board, a few long ones
// across, plenty into the frame and a few down onto its top edge (those
// always start at a photo). the third number makes a second string
// alongside one that's already there (a little apart, hanging lower)
const STRINGS: readonly [From, End, number][] = (
  [
    ...BOARD.slice(1).map((_, i): [From, End, number] => [i, i + 1, 0]),
    [0, 7, 0],
    [8, 4, 0],
    [8, 6, 0],
    [7, 5, 0],
    [9, FRAME, 0],
    [9, FRAME, 1],
    [4, FRAME, 0],
    [4, FRAME, 1],
    [3, FRAME, 0],
    [5, FRAME, 0],
    [2, FRAME, 0],
    [8, FRAME, 0],
    [0, FRAME_TOP, 0],
    [1, FRAME_TOP, 0],
    [2, FRAME_TOP, 0],
  ] as [From, End, number][]
).filter(([a, b]) =>
  [a, b].every((n) => typeof n === "string" || n < BOARD.length),
);

/** round the frame in the middle, the same way every time */
export function scatter(narrow: boolean): Layout {
  const wobble = (n: number) => {
    const x = Math.sin(n * 12.9898) * 43758.5453;
    return x - Math.floor(x) - 0.5; // -0.5 to 0.5
  };
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const out: Layout = {};
  BOARD.forEach((pin, i) => {
    // evenly round an oval, starting top left, with a little give
    const a = -Math.PI * 0.8 + (i / BOARD.length) * Math.PI * 2;
    out[pin.id] = {
      fx: clamp(
        0.5 + Math.cos(a) * (narrow ? 0.66 : 0.6) + wobble(i + 1) * 0.1,
      ),
      fy: clamp(
        0.5 + Math.sin(a) * (narrow ? 0.62 : 0.66) + wobble(i + 31) * 0.1,
      ),
      r: Math.round(wobble(i + 61) * 12 * 10) / 10,
    };
  });
  return out;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** a song fades out, then stops (on phones that ignore the volume, at once
 * at the end of the fade) */
function fadeOut(el: HTMLAudioElement) {
  el.onerror = null;
  const from = el.volume;
  const t0 = performance.now();
  const step = (t: number) => {
    const k = Math.min(1, (t - t0) / FADE_MS);
    el.volume = from * (1 - k);
    if (k < 1) requestAnimationFrame(step);
    else {
      el.pause();
      el.removeAttribute("src");
    }
  };
  requestAnimationFrame(step);
}

/** a string hanging between two points; a second one (k) a touch apart */
function hang(a: [number, number], b: [number, number], k = 0) {
  const dx = b[0] - a[0];
  const sag = Math.min(48, Math.hypot(dx, b[1] - a[1]) * 0.1) * (1 + k * 0.6);
  const y0 = a[1] + k * 7;
  const y1 = b[1] + k * 7;
  const f = (n: number) => n.toFixed(1);
  return `M${f(a[0])} ${f(y0)}C${f(a[0] + dx * 0.4)} ${f(y0 + sag)} ${f(b[0] - dx * 0.4)} ${f(y1 + sag)} ${f(b[0])} ${f(y1)}`;
}

export function Board({
  layout,
  onMove,
}: {
  layout: Layout;
  /** a card was let go (or nudged) somewhere new */
  onMove: (id: string, fx: number, fy: number) => void;
}) {
  // the photo in the frame, and whether its song is playing
  const [placed, setPlaced] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const eject = useRef<HTMLButtonElement>(null);
  const strings = useRef<SVGSVGElement>(null);
  const live = useRef({
    raf: 0,
    until: 0,
    z: 2,
    placed: null as string | null,
    // where focus goes once the frame has changed (keyboard only)
    focus: null as null | "eject" | string,
    // a press that turned into a drag doesn't also count as a press
    dragged: false,
    drag: null as null | {
      id: string;
      el: HTMLElement;
      pointer: number;
      x: number;
      y: number;
      fx: number;
      fy: number;
      roomX: number;
      roomY: number;
      moved: boolean;
      // where it is now, 0–1, and where the pointer was a moment ago
      nx: number;
      ny: number;
      lastX: number;
    },
    audio: null as HTMLAudioElement | null,
  });

  const card = (id: string | null) =>
    id
      ? (area.current?.querySelector<HTMLElement>(`[data-pin="${id}"]`) ?? null)
      : null;

  /** the strings, redrawn from where things are right now */
  const draw = () => {
    const box = area.current;
    const svg = strings.current;
    if (!box || !svg) return;
    const origin = box.getBoundingClientRect();
    const middle = (el: Element | null | undefined): [number, number] => {
      const r = el?.getBoundingClientRect();
      return r
        ? [
            r.left + r.width / 2 - origin.left,
            r.top + r.height / 2 - origin.top,
          ]
        : [0, 0];
    };
    // a photo that's in the frame has its strings run to the frame
    const at = (n: From) =>
      n === FRAME || BOARD[n].id === live.current.placed
        ? middle(frame.current)
        : middle(card(BOARD[n].id));
    // the frame's top edge, as near above the photo as it goes
    const edge = (from: [number, number]): [number, number] => {
      const r = frame.current?.getBoundingClientRect();
      if (!r) return from;
      const left = r.left - origin.left + 28;
      const right = r.right - origin.left - 28;
      return [Math.min(right, Math.max(left, from[0])), r.top - origin.top + 2];
    };
    svg.setAttribute("viewBox", `0 0 ${origin.width} ${origin.height}`);
    const paths = svg.children;
    STRINGS.forEach(([a, b, twin], k) => {
      const from = at(a);
      const inFrame =
        typeof a === "number" && BOARD[a].id === live.current.placed;
      const to = b === FRAME_TOP ? (inFrame ? from : edge(from)) : at(b);
      const same = from[0] === to[0] && from[1] === to[1];
      paths[k]?.setAttribute("d", same ? "" : hang(from, to, twin));
    });
  };

  /** keep redrawing the strings for a while: something is on the move */
  const follow = (ms: number) => {
    const l = live.current;
    l.until = Math.max(l.until, performance.now() + ms);
    if (l.raf) return;
    const tick = () => {
      draw();
      l.raf = performance.now() < l.until ? requestAnimationFrame(tick) : 0;
    };
    l.raf = requestAnimationFrame(tick);
  };

  const stopSong = () => {
    const el = live.current.audio;
    live.current.audio = null;
    if (el) fadeOut(el);
  };

  const playSong = (pin: Pinned) => {
    const src = pin.song?.src;
    if (!src) return;
    // made only now, so nothing is fetched until a photo is played
    const el = new Audio(src);
    live.current.audio = el;
    el.volume = 0;
    const mine = () => live.current.audio === el;
    el.onerror = () => mine() && setPlaying(false);
    el.onended = () => mine() && setPlaying(false);
    el.play()
      .then(() => {
        if (!mine()) return;
        setPlaying(true);
        const t0 = performance.now();
        const step = (t: number) => {
          if (!mine()) return;
          el.volume = Math.min(1, (t - t0) / FADE_MS);
          if (t - t0 < FADE_MS) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      })
      // no file, or stopped before it started
      .catch(() => mine() && setPlaying(false));
  };

  const top = (el: HTMLElement) => {
    const l = live.current;
    l.z += 1;
    el.style.zIndex = String(l.z);
  };

  /** a photo into the frame (the one there goes back), or the frame empty */
  const place = (pin: Pinned | null, focus: null | "eject" | string = null) => {
    stopSong();
    setPlaying(false);
    setPlaced(pin?.id ?? null);
    live.current.placed = pin?.id ?? null;
    live.current.focus = focus;
    const el = card(pin?.id ?? null);
    if (pin && el) {
      // it slips back to where it was, out of sight, for when it comes out
      el.style.setProperty("--fx", String(layout[pin.id].fx));
      el.style.setProperty("--fy", String(layout[pin.id].fy));
      playSong(pin);
    }
    follow(900);
  };

  // the strings once the board is up (following the cards as they come
  // in), and whenever a card is put somewhere new or into the frame (a
  // resize is seen to below)
  // biome-ignore lint/correctness/useExhaustiveDependencies: draw and follow only reach into refs; layout and placed are what move the strings
  useLayoutEffect(() => {
    draw();
    follow(1000);
  }, [layout, placed]);

  // focus follows the photo into the frame (its card goes inert) and out
  useEffect(() => {
    const want = live.current.focus;
    live.current.focus = null;
    if (want === "eject") eject.current?.focus();
    else if (want) card(want)?.focus();
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: follow only reaches into refs; this is set up once
  useEffect(() => {
    const box = area.current;
    if (!box) return;
    const watch = new ResizeObserver(() => follow(100));
    watch.observe(box);
    const l = live.current;
    return () => {
      watch.disconnect();
      cancelAnimationFrame(l.raf);
      l.raf = 0;
      if (l.audio) fadeOut(l.audio);
      l.audio = null;
    };
  }, []);

  /** is the pointer over the frame? (the card trails it by a hair) */
  const overFrame = (e: React.PointerEvent) => {
    const z = frame.current?.getBoundingClientRect();
    if (!z) return false;
    const { clientX: x, clientY: y } = e;
    return x > z.left && x < z.right && y > z.top && y < z.bottom;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLElement>, pin: Pinned) => {
    if (e.button !== 0) return;
    const el = e.currentTarget;
    const box = area.current;
    if (!box) return;
    top(el);
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // not a real pointer (or already gone): the drag still works inside
    }
    const roomX = Math.max(1, box.clientWidth - el.offsetWidth);
    const roomY = Math.max(1, box.clientHeight - el.offsetHeight);
    const spot = layout[pin.id];
    live.current.dragged = false;
    live.current.drag = {
      id: pin.id,
      el,
      pointer: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      fx: spot.fx,
      fy: spot.fy,
      roomX,
      roomY,
      moved: false,
      nx: spot.fx,
      ny: spot.fy,
      lastX: e.clientX,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const d = live.current.drag;
    if (!d || d.pointer !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < DRAG_PX) return;
      d.moved = true;
      d.el.dataset.dragging = "";
    }
    d.nx = clamp01(d.fx + dx / d.roomX);
    d.ny = clamp01(d.fy + dy / d.roomY);
    d.el.style.setProperty("--fx", String(d.nx));
    d.el.style.setProperty("--fy", String(d.ny));
    // it leans a little into the way it's going
    const lean = Math.max(-8, Math.min(8, (e.clientX - d.lastX) * 0.5));
    d.lastX = e.clientX;
    d.el.style.setProperty("--lean", `${lean.toFixed(1)}deg`);
    frame.current?.toggleAttribute("data-hot", overFrame(e));
    follow(300);
  };

  const onPointerEnd = (e: React.PointerEvent<HTMLElement>) => {
    const d = live.current.drag;
    if (!d || d.pointer !== e.pointerId) return;
    live.current.drag = null;
    if (!d.moved) return;
    delete d.el.dataset.dragging;
    d.el.style.removeProperty("--lean");
    frame.current?.removeAttribute("data-hot");
    // a cancelled pointer (the browser took over) has no click to swallow
    live.current.dragged = e.type === "pointerup";
    const pin = BOARD.find((p) => p.id === d.id);
    if (e.type === "pointerup" && pin && overFrame(e)) place(pin, "eject");
    else {
      onMove(d.id, d.nx, d.ny);
      follow(900);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLElement>, pin: Pinned) => {
    const step: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const dir = step[e.key];
    const box = area.current;
    if (!dir || !box) return;
    e.preventDefault();
    const el = e.currentTarget;
    top(el);
    const px = NUDGE_PX * (e.shiftKey ? 4 : 1);
    const spot = layout[pin.id];
    onMove(
      pin.id,
      clamp01(
        spot.fx + (dir[0] * px) / Math.max(1, box.clientWidth - el.offsetWidth),
      ),
      clamp01(
        spot.fy +
          (dir[1] * px) / Math.max(1, box.clientHeight - el.offsetHeight),
      ),
    );
  };

  const onClick = (e: React.MouseEvent, pin: Pinned) => {
    // (enter and space click with no pointer: never a drag)
    const keyboard = e.detail === 0;
    if (live.current.dragged && !keyboard) {
      live.current.dragged = false;
      return;
    }
    place(pin, "eject");
  };

  const shown = BOARD.find((pin) => pin.id === placed);
  const song = shown?.song?.src ? shown.song : null;

  return (
    <div className="board-area" ref={area}>
      <svg className="board-strings" ref={strings} aria-hidden="true">
        {STRINGS.map(([a, b, twin]) => (
          <path key={`${a}-${b}-${twin}`} />
        ))}
      </svg>
      <div
        className="board-frame"
        ref={frame}
        data-full={shown ? "" : undefined}
        data-playing={playing ? "" : undefined}
      >
        <p className="board-frame-empty">
          drop a photo in here
          <br />
          to hear the song it goes with
        </p>
        {shown ? (
          // keyed, so each new photo comes in afresh
          <span key={shown.id} className="board-frame-photo">
            <PhotoFill pin={shown} />
          </span>
        ) : null}
        <div className="board-frame-bar" aria-hidden={shown ? undefined : true}>
          <span className="board-frame-caption">{shown?.caption}</span>
          <span className="board-eq" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <button
            type="button"
            className="board-eject"
            ref={eject}
            tabIndex={shown ? 0 : -1}
            aria-label={shown ? `Take ${shown.caption} out of the frame` : ""}
            onClick={() => shown && place(null, shown.id)}
          >
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <path d="M3 3l6 6M9 3l-6 6" />
            </svg>
          </button>
        </div>
        <span
          className="board-toast"
          data-on={shown && !song ? "" : undefined}
          aria-hidden="true"
        >
          song coming soon
        </span>
      </div>
      <p className="sr-only" aria-live="polite">
        {shown
          ? song
            ? `${shown.caption}: ${playing ? "playing " : ""}${song.title} by ${song.artist}`
            : `${shown.caption}: song coming soon`
          : ""}
      </p>
      {BOARD.map((pin, i) => {
        const spot = layout[pin.id];
        const sizes = SIZES[pin.shape];
        const [w, h] = sizes[i % sizes.length];
        const inFrame = placed === pin.id;
        return (
          <button
            key={pin.id}
            type="button"
            className="pin-card"
            data-pin={pin.id}
            data-in-frame={inFrame ? "" : undefined}
            inert={inFrame}
            aria-label={`${pin.caption}: put it in the frame`}
            style={
              {
                "--fx": spot.fx,
                "--fy": spot.fy,
                "--r": `${spot.r}deg`,
                "--w": w,
                "--h": h,
                "--i": i,
              } as React.CSSProperties
            }
            onPointerDown={(e) => onPointerDown(e, pin)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
            onLostPointerCapture={onPointerEnd}
            onKeyDown={(e) => onKeyDown(e, pin)}
            onFocus={(e) => top(e.currentTarget)}
            onClick={(e) => onClick(e, pin)}
          >
            <span className="pin-photo">
              <PhotoFill pin={pin} />
            </span>
            <span className="pin-caption">{pin.caption}</span>
          </button>
        );
      })}
    </div>
  );
}
