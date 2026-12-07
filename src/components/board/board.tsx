import { useLayoutEffect, useRef, useState } from "react";
import { type Layout, sizeOf } from "@/components/board/arrange";
import { createMotion, type Motion } from "@/components/board/motion";
import { PhotoFill } from "@/components/board/scenes";
import { BOARD, type Pinned } from "@/content/board";

export type { Layout, Spot } from "@/components/board/arrange";

/*
 * the board itself, inside the dialog (see board/index.tsx): photos round
 * a record in the middle, tied to their neighbours with string. drag a
 * photo onto the record (or just press it) and it springs into place there
 * and its song plays; the one that was there goes back to its own place.
 * drag it off again, press it again, or press the cross under the record,
 * and the song fades out.
 *
 * how things move (the springs, the strings, sliding to a stop) is all in
 * board/motion.ts, outside react; here is what's on the board and what
 * plays. where the photos go the first time is board/arrange.ts.
 */

const NUDGE_PX = 12; // an arrow key; with shift, four times as far
const FADE_MS = 600;
// a string round the board between each photo and the next, and three to
// the record: the paths are made here and drawn by motion.ts
const TIES = BOARD.length + Math.min(3, BOARD.length);

/** a song fades out, then stops (on phones that ignore the volume, at once
 * at the end of the fade) */
function fadeOut(el: HTMLAudioElement) {
  el.onerror = null;
  el.ontimeupdate = null;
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

export function Board({
  layout,
  from,
  onArrange,
  onMove,
}: {
  /** where each photo was left, or null to lay them out afresh */
  layout: Layout | null;
  /** where the board came out of, in window pixels */
  from: { x: number; y: number } | null;
  onArrange: (layout: Layout) => void;
  /** a card came to rest (or was nudged) somewhere new */
  onMove: (id: string, fx: number, fy: number) => void;
}) {
  // the photo on the record, and what its song is doing
  const [placed, setPlaced] = useState<string | null>(null);
  const [sound, setSound] = useState<"none" | "loading" | "playing" | "error">(
    "none",
  );
  const area = useRef<HTMLDivElement>(null);
  const zone = useRef<HTMLDivElement>(null);
  const now = useRef<HTMLDivElement>(null);
  const strings = useRef<SVGSVGElement>(null);
  const pins = useRef<SVGSVGElement>(null);
  const motion = useRef<Motion | null>(null);
  const live = useRef({
    audio: null as HTMLAudioElement | null,
    // a press that turned into a drag doesn't also count as a press
    dragged: false,
  });

  const cardEl = (id: string) =>
    area.current?.querySelector<HTMLElement>(`[data-pin="${id}"]`) ?? null;

  const stopSong = () => {
    const el = live.current.audio;
    live.current.audio = null;
    if (el) fadeOut(el);
    now.current?.style.setProperty("--p", "0");
  };

  const playSong = (pin: Pinned) => {
    const src = pin.song?.src;
    if (!src) return;
    // made only now, so nothing is fetched until a photo is played
    const el = new Audio(src);
    live.current.audio = el;
    el.volume = 0;
    setSound("loading");
    const mine = () => live.current.audio === el;
    el.onerror = () => mine() && setSound("error");
    el.onended = () => mine() && setSound("none");
    // how far through it is, straight onto the bar
    el.ontimeupdate = () => {
      if (mine() && el.duration)
        now.current?.style.setProperty(
          "--p",
          (el.currentTime / el.duration).toFixed(4),
        );
    };
    el.play()
      .then(() => {
        if (!mine()) return;
        setSound("playing");
        const t0 = performance.now();
        const step = (t: number) => {
          if (!mine()) return;
          el.volume = Math.min(1, (t - t0) / FADE_MS);
          if (t - t0 < FADE_MS) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      })
      // no file, or stopped before it started
      .catch(() => mine() && setSound("error"));
  };

  /** a photo onto the record (the one there goes back), or the record bare */
  const place = (pin: Pinned | null) => {
    stopSong();
    setSound("none");
    setPlaced(pin?.id ?? null);
    motion.current?.setPlaced(pin ? BOARD.indexOf(pin) : -1);
    if (pin) playSong(pin);
  };

  // the motion, once the board is in the page (and gone with it)
  // biome-ignore lint/correctness/useExhaustiveDependencies: set up once; layout, from and the callbacks are only read at the start, and the engine keeps its own state after that
  useLayoutEffect(() => {
    const box = area.current;
    const z = zone.current;
    const s = strings.current;
    const p = pins.current;
    if (!box || !z || !s || !p) return;
    const cards = BOARD.map((pin) => cardEl(pin.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (cards.length !== BOARD.length) return;
    const m = createMotion({
      area: box,
      zone: z,
      cards,
      strings: s,
      pins: p,
      board: BOARD,
      layout,
      from,
      reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      onArrange,
      onMove,
      // dropped on the record, or dragged off it (it stays where it's left)
      onDrop: (id) => {
        const pin = BOARD.find((q) => q.id === id) ?? null;
        if (pin) place(pin);
        else {
          stopSong();
          setSound("none");
          setPlaced(null);
        }
      },
    });
    motion.current = m;
    const watch = new ResizeObserver(() => m.resize());
    watch.observe(box);
    const l = live.current;
    return () => {
      watch.disconnect();
      m.destroy();
      motion.current = null;
      if (l.audio) fadeOut(l.audio);
      l.audio = null;
    };
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLElement>, i: number) => {
    if (e.button !== 0) return;
    const m = motion.current;
    if (!m?.grab(i, e.nativeEvent)) return;
    live.current.dragged = false;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // not a real pointer (or already gone): the drag still works inside
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    motion.current?.move(e.nativeEvent);
  };

  const onPointerEnd = (e: React.PointerEvent<HTMLElement>) => {
    const was = motion.current?.release(e.nativeEvent, e.type !== "pointerup");
    // a cancelled pointer (the browser took over) has no click to swallow
    if (was && e.type === "pointerup") live.current.dragged = true;
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLElement>, i: number) => {
    const step: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const dir = step[e.key];
    if (!dir) return;
    e.preventDefault();
    const px = NUDGE_PX * (e.shiftKey ? 4 : 1);
    motion.current?.nudge(i, dir[0] * px, dir[1] * px);
  };

  const onClick = (e: React.MouseEvent, pin: Pinned) => {
    // (enter and space click with no pointer: never a drag)
    const keyboard = e.detail === 0;
    if (live.current.dragged && !keyboard) {
      live.current.dragged = false;
      return;
    }
    place(placed === pin.id ? null : pin);
  };

  const shown = BOARD.find((pin) => pin.id === placed);
  const song = shown?.song?.src ? shown.song : null;
  const status = !shown
    ? ""
    : !song
      ? "song coming soon"
      : sound === "error"
        ? "couldn't play this one"
        : sound === "loading"
          ? "starting…"
          : `${song.title} · ${song.artist}`;

  return (
    <div className="board-area" ref={area}>
      <div
        className="board-zone"
        ref={zone}
        data-full={shown ? "" : undefined}
        data-playing={sound === "playing" ? "" : undefined}
        aria-hidden="true"
      >
        <span className="board-record">
          <span className="board-disc" />
          <span className="board-shine" />
        </span>
      </div>
      <div className="board-under">
        <p className="board-hint" hidden={!!shown}>
          <span className="board-hint-idle">
            drop a photo on the record
            <br />
            to hear its song
          </span>
          <span className="board-hint-hot">let go to play it</span>
        </p>
        <div
          className="board-now"
          ref={now}
          hidden={!shown}
          data-song={song ? "" : undefined}
          data-playing={sound === "playing" ? "" : undefined}
        >
          <span className="board-eq" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
          <span className="board-now-text">
            <span className="board-now-title">{shown?.caption}</span>
            <span className="board-now-song">{status}</span>
          </span>
          <button
            type="button"
            className="board-eject"
            aria-label={shown ? `Take ${shown.caption} off the record` : ""}
            onClick={() => {
              if (!shown) return;
              const id = shown.id;
              place(null);
              cardEl(id)?.focus();
            }}
          >
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <path d="M3 3l6 6M9 3l-6 6" />
            </svg>
          </button>
          <span className="board-progress" aria-hidden="true" />
        </div>
      </div>
      <svg className="board-strings" ref={strings} aria-hidden="true">
        {Array.from({ length: TIES }, (_, n) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed set of strings, each always the same one
          <path key={n} />
        ))}
      </svg>
      <p className="sr-only" aria-live="polite">
        {shown ? `${shown.caption}: ${status}` : ""}
      </p>
      {BOARD.map((pin, i) => {
        const on = placed === pin.id;
        const [w, h] = sizeOf(pin, i);
        return (
          <button
            key={pin.id}
            type="button"
            className="pin-card"
            data-pin={pin.id}
            data-on={on ? "" : undefined}
            aria-pressed={on}
            aria-label={
              on
                ? `${pin.caption}: on the record, press to take it off`
                : `${pin.caption}: play its song`
            }
            style={
              {
                "--w": w,
                "--h": h,
                "--i": i,
              } as React.CSSProperties
            }
            onPointerDown={(e) => onPointerDown(e, i)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
            onLostPointerCapture={onPointerEnd}
            onKeyDown={(e) => onKeyDown(e, i)}
            onFocus={() => motion.current?.raise(i)}
            onClick={(e) => onClick(e, pin)}
          >
            <span className="pin-photo">
              <PhotoFill pin={pin} />
            </span>
            <span className="pin-caption">{pin.caption}</span>
          </button>
        );
      })}
      <svg className="board-pins" ref={pins} aria-hidden="true">
        {Array.from({ length: TIES * 2 }, (_, n) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: two pins per string, fixed
          <circle key={n} r="2.6" />
        ))}
      </svg>
    </div>
  );
}
