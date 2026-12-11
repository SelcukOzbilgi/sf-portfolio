import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  type Layout,
  type Places,
  sizeOf,
  TICKET_H,
  TICKET_TALL,
  ticketRoom,
} from "@/components/board/arrange";
import { createMotion, type Motion } from "@/components/board/motion";
import {
  createPlayer,
  END_S,
  type Player,
  type SongState,
} from "@/components/board/player";
import { PhotoFill } from "@/components/board/scenes";
import { scratch } from "@/components/board/scratch";
import { createTear, type Tear } from "@/components/board/tear";
import { tearSound } from "@/components/board/tearsound";
import { BOARD, type Pinned, songSources } from "@/content/board";

export type { Layout, Places, Spot } from "@/components/board/arrange";

/*
 * the board itself, inside the dialog (see board/index.tsx): photos round
 * a turntable in the middle, tied to their neighbours with string. drag a
 * photo onto the record (or just press it) and it springs into place there
 * and its song plays; the one that was there goes back to its own place.
 * drag it off again, press it again, or press the cross under the record,
 * and the song fades out. anywhere else, a photo stays exactly where it's
 * put (until the header's reset).
 *
 * how things move (the springs, the strings, where a photo may go) is all
 * in board/motion.ts, outside react; here is what's on the board and what
 * plays. where the photos go the first time is board/arrange.ts.
 */

const NUDGE_PX = 12; // an arrow key; with shift, four times as far
// the record comes up to speed over a song's first moments, and runs down
// to a stop over its last END_S seconds (as its sound fades)
const SPIN_UP_S = 0.8;
// Apple's own small Apple Music badge (78x16), from Apple's marketing tools:
// used as served, never copied here or recoloured, and never under the 12px
// Apple allows for it (the 30px "Listen on" badge doesn't fit under the
// record without pushing the photos away; round 8r)
const APPLE_BADGE =
  "https://toolbox.marketingtools.apple.com/api/v2/badges/listen-on-apple-music/compact/en-us";
// a string round the board between each photo and the next, and three to
// the record: the paths are made here and drawn by motion.ts
const TIES = BOARD.length + Math.min(3, BOARD.length);

/** what's playing: never narrower than this (unless the window is), on a
 * big screen a quarter of the window, and never wider than this */
const TICKET_MIN = 272;
const TICKET_SHARE = 0.24;
const TICKET_MAX = 460;

/** 83 -> "1:23" */
const clock = (s: number) => {
  const n = Math.max(0, Math.floor(s));
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
};

export function Board({
  layout,
  places,
  reset,
  from,
  closing = false,
  onArrange,
  onMove,
}: {
  /** where the board lays the photos out, or null to lay them out afresh */
  layout: Layout | null;
  /** where photos were put by hand (they go back there) */
  places: Places;
  /** goes up by one each time the header's reset is pressed */
  reset: number;
  /** where the board came out of, in window pixels */
  from: { x: number; y: number } | null;
  /** the board is fading away (its song stops then, not when it's gone) */
  closing?: boolean;
  onArrange: (layout: Layout) => void;
  /** a card was put (or nudged) somewhere new: its middle, 0–1 of the sheet */
  onMove: (id: string, x: number, y: number) => void;
}) {
  // the photo on the record, and what its song is doing
  const [placed, setPlaced] = useState<string | null>(null);
  const [sound, setSound] = useState<SongState>("idle");
  const area = useRef<HTMLDivElement>(null);
  const zone = useRef<HTMLDivElement>(null);
  const disc = useRef<HTMLImageElement>(null);
  const now = useRef<HTMLDivElement>(null);
  const time = useRef<HTMLSpanElement>(null);
  const songLine = useRef<HTMLSpanElement>(null);
  const under = useRef<HTMLDivElement>(null);
  const tab = useRef<HTMLSpanElement>(null);
  const tear = useRef<Tear | null>(null);
  // where the board itself puts the photos (what's playing is sized to them)
  const spots = useRef<Layout | null>(layout);
  const strings = useRef<SVGSVGElement>(null);
  const pins = useRef<SVGSVGElement>(null);
  const motion = useRef<Motion | null>(null);
  const live = useRef({
    // a press that turned into a drag doesn't also count as a press
    dragged: false,
  });
  // the one audio element, made the first time a photo is played
  const player = useRef<Player | null>(null);

  const cardEl = (id: string) =>
    area.current?.querySelector<HTMLElement>(`[data-pin="${id}"]`) ?? null;

  /** how fast the record turns, from where the song is: up to speed over
   * its first moments, down to a stop with its last seconds (an ease-out,
   * so it ends exactly as the sound does). it's the css turn's own speed,
   * so it carries on from wherever the record is; the turn still runs and
   * stops with data-playing. (reduced motion: no turn to slow) */
  const spin = (at: number, of: number) => {
    const turn = disc.current
      ?.getAnimations()
      .find((a) => "animationName" in a && a.animationName === "board-spin");
    if (!turn) return;
    // (never quite 0: a css turn paused at speed 0 loses its place in
    // chrome, and the record would jump back to where it started)
    const rate = of
      ? Math.max(0.02, Math.min(1, at / SPIN_UP_S, (of - at) / END_S))
      : 1;
    if (Math.abs(turn.playbackRate - rate) > 0.001) turn.playbackRate = rate;
  };

  /** the bar and the clock, straight from the audio (no re-render) */
  const showTime = (at: number, of: number) => {
    now.current?.style.setProperty("--p", of ? (at / of).toFixed(4) : "0");
    if (time.current) time.current.textContent = of ? clock(at) : "";
    spin(at, of);
  };

  const songs = () => {
    if (!player.current)
      player.current = createPlayer({ state: setSound, time: showTime });
    return player.current;
  };

  // the board starting to fade away: the song fades with it, and nothing it
  // was still waiting for (a preview, a fallback) starts after that
  useEffect(() => {
    if (!closing) return;
    player.current?.stop();
    // (and a photo still being scratched goes quiet now, not at unmount)
    scratch.stop();
  }, [closing]);

  /** a photo onto the record (the one there goes back), or the record bare */
  // (called from the press or the drop itself, so the browser lets it play)
  const place = (pin: Pinned | null) => {
    setPlaced(pin?.id ?? null);
    motion.current?.setPlaced(pin ? BOARD.indexOf(pin) : -1);
    if (pin?.song) songs().play(songSources(pin.song), pin.song);
    else player.current?.stop();
  };

  /** round 8w: what's playing is as wide as the room under the record
   * allows with the photos where the board puts them (no photo moves for
   * it), up to a quarter of the window on a big screen; on a phone the
   * window less a margin each side. round 8x: where there's the height
   * for it, the song and who it's by each get a line (data-tall) */
  const fitTicket = () => {
    const box = area.current;
    const el = now.current;
    const k = Number.parseFloat(box?.style.getPropertyValue("--s") ?? "");
    if (!box || !el || !spots.current || !k) return;
    const vw = window.innerWidth;
    const room = (tall: number) =>
      ticketRoom(
        box.clientWidth,
        box.clientHeight,
        k,
        BOARD,
        spots.current ?? {},
        tall,
      );
    const want = Math.min(
      TICKET_MAX,
      vw <= 700 ? vw - 32 : Math.max(TICKET_MIN, vw * TICKET_SHARE),
    );
    const least = Math.min(TICKET_MIN, vw - 48);
    const roomTall = Math.min(room(TICKET_TALL), want);
    const tall = roomTall >= least;
    const w = tall ? roomTall : Math.max(least, Math.min(room(TICKET_H), want));
    if (tall) el.dataset.tall = "";
    else delete el.dataset.tall;
    el.style.setProperty("--ticket", `${Math.floor(w)}px`);
    fitLine();
  };

  /** a song's words longer than their room: a little smaller, down to
   * 9.5px; still too long, they end in an ellipsis (no motion). the
   * photo's words likewise, down to 13px, then an ellipsis */
  const fitLine = () => {
    const line = songLine.current;
    if (!line) return;
    const title = now.current?.querySelector<HTMLElement>(".board-now-title");
    if (title) {
      for (const ts of [14.5, 14, 13.5, 13]) {
        title.style.setProperty("--ts", `${ts}px`);
        if (title.scrollWidth <= title.clientWidth + 0.5) break;
      }
      // (still cut, beside a stopped song's play button: whole on hover)
      if (title.scrollWidth > title.clientWidth + 0.5)
        title.title = title.textContent ?? "";
      else title.removeAttribute("title");
    }
    const parts = [line, ...line.children].filter(
      (el): el is HTMLElement => el instanceof HTMLElement,
    );
    const over = () =>
      parts.some(
        (el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 0.5,
      );
    for (const fs of [10.5, 10, 9.5]) {
      line.style.setProperty("--fs", `${fs}px`);
      if (!over()) break;
    }
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: set up once; fitLine only reads refs
  useEffect(() => {
    const line = songLine.current;
    if (!line) return;
    const watch = new ResizeObserver(fitLine);
    watch.observe(line);
    return () => watch.disconnect();
  }, []);

  // the motion, once the board is in the page (and gone with it)
  // biome-ignore lint/correctness/useExhaustiveDependencies: set up once; layout, places, from and the callbacks are only read at the start, and the engine keeps its own state after that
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
      places,
      from,
      reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      onArrange: (l) => {
        spots.current = l;
        onArrange(l);
        fitTicket();
      },
      onMove,
      // dropped on the record, or dragged off it (it stays where it's left)
      onDrop: (id) => {
        const pin = BOARD.find((q) => q.id === id) ?? null;
        if (pin) place(pin);
        else {
          player.current?.stop();
          setPlaced(null);
        }
      },
    });
    motion.current = m;
    fitTicket();
    const watch = new ResizeObserver(() => {
      m.resize();
      fitTicket();
    });
    watch.observe(box);
    // (the board's scale is the engine's, on the sheet: once it changes)
    const scaled = new MutationObserver(fitTicket);
    scaled.observe(box, { attributes: true, attributeFilter: ["style"] });
    return () => {
      watch.disconnect();
      scaled.disconnect();
      m.destroy();
      motion.current = null;
      // the board shutting: the song fades out with it
      player.current?.destroy();
      player.current = null;
    };
  }, []);

  // the header's reset: every photo back where the board lays it out
  const resetSeen = useRef(reset);
  useEffect(() => {
    if (reset === resetSeen.current) return;
    resetSeen.current = reset;
    motion.current?.reset();
  }, [reset]);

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
  const song = shown?.song ?? null;
  const status = !song
    ? "song coming soon"
    : sound === "error"
      ? "song not found"
      : sound === "loading"
        ? "starting…"
        : sound === "paused"
          ? "paused"
          : sound === "ended"
            ? "preview ended"
            : `${song.title} · ${song.artist}`;
  // what a screen reader hears when it changes
  const said = !shown
    ? ""
    : !song
      ? `${shown.caption}: song coming soon`
      : sound === "playing"
        ? `Now playing ${song.title} by ${song.artist}`
        : sound === "error"
          ? `${shown.caption}: song not found`
          : sound === "ended"
            ? `${song.title}: preview ended`
            : sound === "paused"
              ? `${song.title} paused`
              : "";
  // a stopped song starts again from the pill's play button (its name)
  const again =
    sound === "ended" ? "Play again:" : sound === "paused" ? "Play" : null;

  // the stub tears off (round 8x): set up with each song's ticket; torn
  // off, a stopped song starts again (it's the press, so it may)
  const stopped = useRef(false);
  useEffect(() => {
    stopped.current = sound === "paused" || sound === "ended";
  }, [sound]);
  const ticket = song ? placed : null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new ticket for each song (placed); the rest is read through refs
  useEffect(() => {
    const t = tab.current;
    const host = under.current;
    const el = now.current;
    const part = (s: string) => t?.querySelector<HTMLElement>(s) ?? null;
    const fixed = part(".board-stub:not(.board-flap)");
    const flap = part(".board-flap");
    const perf = part(".board-perf");
    const edge = part(".board-edge i");
    if (!t || !host || !el || !fixed || !flap || !perf || !edge) return;
    const made = createTear({
      tab: t,
      fixed,
      flap,
      perf,
      edge,
      ticket: el,
      host,
      reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      sound: tearSound,
      onTear: () => {
        if (stopped.current) player.current?.resume();
      },
    });
    tear.current = made;
    return () => {
      made.destroy();
      delete el.dataset.torn;
      tear.current = null;
    };
  }, [ticket]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: measured again whenever the words change (status)
  useLayoutEffect(fitLine, [status]);

  // the song's line, whole (an ellipsis may cut it on the ticket)
  const line = song ? `${song.title} · ${song.artist}` : status;
  const split = !!song && status === line;
  // a ticket number, the same each time for each photo
  const no = String(
    (((BOARD.findIndex((q) => q.id === placed) + 3) * 137) % 900) + 100,
  );

  return (
    <div className="board-area" ref={area}>
      <div
        className="board-zone"
        ref={zone}
        data-full={shown ? "" : undefined}
        data-playing={sound === "playing" ? "" : undefined}
        data-sound={song ? sound : undefined}
        // the preview has run out: once the record stops, the tonearm lifts
        data-lifted={song && sound === "ended" ? "" : undefined}
        aria-hidden="true"
      >
        {/* the turntable; the record on its platter turns while a song
            plays; its tonearm laid back over the record. (plain images:
            fixed files, sized by the board, the zone named for them) */}
        {/* biome-ignore lint/performance/noImgElement: a fixed picture sized by the board's own scale */}
        <img
          className="board-deck"
          src="/board/deck.webp"
          alt=""
          width={620}
          height={506}
          decoding="async"
          draggable={false}
        />
        <span className="board-record">
          {/* biome-ignore lint/performance/noImgElement: a fixed picture sized by the board's own scale */}
          <img
            className="board-disc"
            ref={disc}
            src="/board/record.webp"
            alt=""
            width={464}
            height={464}
            decoding="async"
            draggable={false}
          />
        </span>
        {/* biome-ignore lint/performance/noImgElement: a fixed picture sized by the board's own scale */}
        <img
          className="board-arm"
          src="/board/arm.webp"
          alt=""
          width={620}
          height={506}
          decoding="async"
          draggable={false}
        />
      </div>
      <div className="board-under" ref={under}>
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
          data-sound={song ? sound : undefined}
        >
          {/* the cover, with the little bars on it (or just the bars) */}
          <span className="board-art" aria-hidden="true">
            {song?.artwork ? (
              // biome-ignore lint/performance/noImgElement: a 34px cover from Apple's servers, shown as it is
              <img
                src={song.artwork}
                alt=""
                width={34}
                height={34}
                decoding="async"
              />
            ) : null}
            <span className="board-eq">
              <i />
              <i />
              <i />
              <i />
            </span>
          </span>
          <span className="board-now-text">
            <span className="board-now-title">{shown?.caption}</span>
            <span className="board-now-time" ref={time} aria-hidden="true" />
            <span
              className="board-now-song"
              ref={songLine}
              title={split ? line : undefined}
            >
              <span className="board-now-s">{split ? song.title : status}</span>
              {split ? (
                <>
                  <span className="board-now-sep"> · </span>
                  <span className="board-now-a">{song.artist}</span>
                </>
              ) : null}
            </span>
          </span>
          {/* a stopped song starts again from here: its own button, so it's
              never cut off with the words */}
          {song && again ? (
            <button
              type="button"
              className="board-again"
              aria-label={`${again} ${song.title}`}
              title={sound === "ended" ? "play again" : "play"}
              onClick={() => {
                // (a new ticket for it, if its stub was torn off)
                tear.current?.reset();
                player.current?.resume();
              }}
            >
              <svg viewBox="0 0 12 12" aria-hidden="true">
                <path d="M4 2.6v6.8L9.6 6z" />
              </svg>
            </button>
          ) : null}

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
          {/* a row of its own: the preview's credit, and Apple's badge to
              the song (their preview terms ask for both, next to the sound) */}
          {song ? (
            <span className="board-foot">
              <span className="board-courtesy">
                provided courtesy of iTunes
              </span>
              {song.appleUrl ? (
                <a
                  className="board-apple"
                  href={song.appleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  draggable={false}
                >
                  {/* biome-ignore lint/performance/noImgElement: Apple's hosted badge, shown exactly as served */}
                  <img
                    src={APPLE_BADGE}
                    alt="Listen on Apple Music"
                    width={68}
                    height={14}
                    decoding="async"
                    draggable={false}
                  />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : null}
            </span>
          ) : null}
          {/* the stub at the ticket's end, past a dotted line: only the
              ticket's marks on it, and it tears off (tear.ts); the credit
              and Apple's badge are on the ticket and stay */}
          {song ? (
            <span className="board-tab" ref={tab} aria-hidden="true">
              <span className="board-edge">
                <i />
              </span>
              <span className="board-stub">
                <span className="board-marks">
                  <b>admit one</b>
                  <span>side a · {no}</span>
                </span>
              </span>
              <span className="board-stub board-flap">
                <span className="board-marks">
                  <b>admit one</b>
                  <span>side a · {no}</span>
                </span>
              </span>
              <span className="board-perf" />
            </span>
          ) : null}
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
        {said}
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
