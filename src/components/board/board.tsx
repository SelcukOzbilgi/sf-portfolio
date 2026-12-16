import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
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
/** the tonearm (round 8z): turned about its pivot from where the art
 * draws it, in degrees. at rest it's out past the record's edge; it comes
 * down on the lead-in groove and is carried in across the whole record as
 * the preview plays, to the run-out groove at its end (board.css) */
const ARM_REST = -15;
const ARM_LEAD = -4.8;
const ARM_RUNOUT = 17.6;
// a pause: the record runs down to a stop over this long
const COAST_MS = 600;
/** a song from the lead-in (a new one, or again): the arm is lifted (0.2 s)
 * and then swung there (0.7 s, board.css) before it may come down, however
 * soon the sound is ready (round 8z fix) */
const CUE_MS = 900;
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
  // the tonearm's own layer, over the photos (one lying on the record too)
  const armzone = useRef<HTMLDivElement>(null);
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
  // when the record last began to turn (a song, or one going on after a
  // pause): it comes up to speed from there
  const turning = useRef(0);

  // the arm on its way to the lead-in (CUE_MS): its own clock, not the
  // sound's (a song ready in a frame would otherwise skip the lift)
  const [cueing, setCueing] = useState(false);
  const cueTimer = useRef(0);
  const uncue = () => {
    window.clearTimeout(cueTimer.current);
    setCueing(false);
  };
  const cue = () => {
    window.clearTimeout(cueTimer.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setCueing(false);
      return;
    }
    // (on the page before the song is asked for: that sends the arm's place
    // back to the start at once, and under "play" it would swing there
    // straight away, with no lift)
    flushSync(() => setCueing(true));
    cueTimer.current = window.setTimeout(() => setCueing(false), CUE_MS);
  };
  useEffect(() => () => window.clearTimeout(cueTimer.current), []);

  const cardEl = (id: string) =>
    area.current?.querySelector<HTMLElement>(`[data-pin="${id}"]`) ?? null;

  /** how fast the record turns, from where the song is: up to speed over
   * its first moments, down to a stop with its last seconds (an ease-out,
   * so it ends exactly as the sound does). it's the css turn's own speed,
   * so it carries on from wherever the record is; the turn still runs and
   * stops with data-playing. (reduced motion: no turn to slow) */
  // the tonearm's sway (its css animation; not its moves between places)
  const sway = () =>
    armzone.current
      ?.querySelector(".board-arm")
      ?.getAnimations({ subtree: true })
      .filter(
        (a) => "animationName" in a && a.animationName === "board-arm-sway",
      ) ?? [];

  const spin = (at: number, of: number) => {
    const turn = disc.current
      ?.getAnimations()
      .find((a) => "animationName" in a && a.animationName === "board-spin");
    if (!turn) return;
    // (never quite 0: a css turn paused at speed 0 loses its place in
    // chrome, and the record would jump back to where it started)
    const up = (performance.now() - turning.current) / 1000 / SPIN_UP_S;
    const rate = of
      ? Math.max(0.02, Math.min(1, at / SPIN_UP_S, up, (of - at) / END_S))
      : 1;
    if (Math.abs(turn.playbackRate - rate) > 0.001) turn.playbackRate = rate;
    // the tonearm's sway rides the record's turn, at its speed
    for (const a of sway())
      if (Math.abs(a.playbackRate - rate) > 0.001) a.playbackRate = rate;
  };

  /** the bar and the clock, straight from the audio (no re-render) */
  const showTime = (at: number, of: number) => {
    const p = of ? (at / of).toFixed(4) : "0";
    now.current?.style.setProperty("--p", p);
    // the tonearm follows the song in across the record, and lifts off it
    // as its last seconds fade
    const r = armzone.current;
    if (r) {
      r.style.setProperty("--arm-p", p);
      if (of && of - at < END_S) r.dataset.fade = "";
      else delete r.dataset.fade;
    }
    if (time.current) time.current.textContent = of ? clock(at) : "";
    // (a pause running the record down sets its own speed)
    const z = zone.current;
    if (!z || !("coast" in z.dataset)) spin(at, of);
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
    if (pin?.song) {
      cue();
      songs().play(songSources(pin.song), pin.song);
    } else {
      uncue();
      player.current?.stop();
    }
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
    // (still cut: whole on hover; never a tooltip for words already whole)
    if (over()) line.title = line.textContent ?? "";
    else line.removeAttribute("title");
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
    const cardPins = BOARD.map((pin) =>
      box.querySelector<SVGSVGElement>(`.board-pins[data-of="${pin.id}"]`),
    ).filter((el): el is SVGSVGElement => el !== null);
    if (cardPins.length !== BOARD.length) return;
    const m = createMotion({
      area: box,
      zone: z,
      cards,
      strings: s,
      pins: p,
      cardPins,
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
  // the ticket's play button: a playing song pauses from it, and a paused
  // or ended one goes on (ended: from the start) (its name says which)
  const going = sound === "playing" || sound === "loading";
  const toggle = !!song && (going || sound === "paused" || sound === "ended");
  const toggleName = going
    ? "Pause"
    : sound === "ended"
      ? "Play again:"
      : "Play";

  // the tonearm (round 8z): out at its rest; a song from the lead-in (a new
  // one, or again): lifted, swung to the lead-in, then lowered ("cue" for
  // CUE_MS, whatever the sound is doing); carried in with the song; lifted
  // where it is as its last seconds fade (data-fade, from showTime), while
  // it's paused, or waiting for the sound to go on; home to its rest once
  // the record has run down at the end
  const arm =
    !song || sound === "idle" || sound === "error"
      ? "rest"
      : sound === "ended"
        ? "home"
        : sound === "paused"
          ? "lift"
          : cueing
            ? "cue"
            : sound === "loading"
              ? "lift"
              : "play";

  // a pause: the record runs down to a stop (not dead still at once), and
  // going on it comes back up to speed (spin)
  const was = useRef<SongState>("idle");
  // biome-ignore lint/correctness/useExhaustiveDependencies: on each change of what the song is doing; sway only reads refs
  useEffect(() => {
    const before = was.current;
    was.current = sound;
    if (sound === "playing" && before !== "playing")
      turning.current = performance.now();
    const z = zone.current;
    const turn = disc.current
      ?.getAnimations()
      .find((a) => "animationName" in a && a.animationName === "board-spin");
    const r = armzone.current;
    if (sound !== "paused" || before !== "playing" || !z || !r || !turn) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const swaying = sway();
    const from = turn.playbackRate;
    const t0 = performance.now();
    let raf = 0;
    // (the record and the arm's sway both run down)
    const coast = (on: boolean) => {
      for (const el of [z, r]) {
        if (on) el.dataset.coast = "";
        else delete el.dataset.coast;
      }
    };
    coast(true);
    const step = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / COAST_MS));
      const rate = Math.max(0.02, from * (1 - k) * (1 - k));
      turn.playbackRate = rate;
      for (const a of swaying) a.playbackRate = rate;
      if (k < 1) raf = requestAnimationFrame(step);
      else coast(false);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      coast(false);
    };
  }, [sound]);

  /** the ticket's play button. the player says what the song is doing (the
   * render's `sound` can be a frame behind it). the torn stub stays torn
   * through a pause and going on: only "play again" (the end) or a new song
   * prints a new one */
  const toggleSong = () => {
    const p = player.current;
    if (!p) return;
    const s = p.state();
    if (s === "playing" || s === "loading") {
      p.pause();
      return;
    }
    if (s === "ended") {
      tear.current?.reset();
      cue();
    }
    p.resume();
  };

  // the stub tears off (round 8x): set up with each song's ticket; torn
  // off, a stopped song starts again (it's the press, so it may), keeping
  // its torn ticket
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
        const s = player.current?.state();
        if (s === "ended") cue();
        if (s === "paused" || s === "ended") player.current?.resume();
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
        aria-hidden="true"
      >
        {/* the turntable; the record on its platter turns while a song
            plays; its tonearm (a picture of its own, round 8z) is in its own
            layer below. (plain images: fixed files, sized by the board, the
            zone named for them) */}
        {/* biome-ignore lint/performance/noImgElement: a fixed picture sized by the board's own scale */}
        <img
          className="board-deck"
          src="/board/deck-base.webp"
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
            <span className="board-now-song" ref={songLine}>
              <span className="board-now-s">{split ? song.title : status}</span>
              {split ? (
                <>
                  <span className="board-now-sep"> · </span>
                  <span className="board-now-a">{song.artist}</span>
                </>
              ) : null}
            </span>
          </span>
          {/* a playing song pauses here, and a stopped one goes on (or, at
              its end, starts again): its own button, so it's never cut off
              with the words */}
          {song && toggle ? (
            <button
              type="button"
              className="board-again"
              data-going={going ? "" : undefined}
              aria-label={`${toggleName} ${song.title}`}
              onClick={toggleSong}
            >
              <svg viewBox="0 0 12 12" aria-hidden="true">
                {going ? (
                  <path d="M3.4 2.6h1.9v6.8H3.4zM6.7 2.6h1.9v6.8H6.7z" />
                ) : (
                  <path d="M4 2.6v6.8L9.6 6z" />
                )}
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
          {/* the stub at the ticket's end, past a dotted line: only the
              ticket's marks on it, and it tears off (tear.ts) */}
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
      {/* the tonearm: the deck's box again, but over the photos, so it
          passes over one lying on the record (round 8z fix). nothing in it
          takes a press */}
      <div
        className="board-armzone"
        ref={armzone}
        data-arm={arm}
        data-playing={sound === "playing" ? "" : undefined}
        style={
          {
            "--arm-rest": `${ARM_REST}deg`,
            "--arm-lead": `${ARM_LEAD}deg`,
            "--arm-span": `${ARM_RUNOUT - ARM_LEAD}deg`,
          } as React.CSSProperties
        }
        aria-hidden="true"
      >
        {/* the arm's base (its pivot and cue lever), cut out of the deck's
            own picture at the same size (scratchpad r8z/pivot/crop.py), so
            a photo never comes between the base and the arm on it */}
        {/* biome-ignore lint/performance/noImgElement: a fixed picture sized by the board's own scale */}
        <img
          className="board-arm-base"
          src="/board/arm-base.webp"
          alt=""
          width={620}
          height={506}
          decoding="async"
          draggable={false}
        />
        {/* the arm, turned about its pivot; its shadow a dark copy of it
              under it, set off down and to the right on the board (board.css) */}
        <span className="board-arm">
          <span className="board-arm-shade">
            {/* biome-ignore lint/performance/noImgElement: a fixed picture sized by the board's own scale */}
            <img
              src="/board/arm-full.webp"
              alt=""
              width={620}
              height={506}
              decoding="async"
              draggable={false}
            />
          </span>
          {/* biome-ignore lint/performance/noImgElement: a fixed picture sized by the board's own scale */}
          <img
            className="board-arm-top"
            src="/board/arm-full.webp"
            alt=""
            width={620}
            height={506}
            decoding="async"
            draggable={false}
          />
        </span>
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
      {/* the pins, made by motion.ts: the record's on the deck, under every
          photo; each photo's in its own layer, stacked just above it */}
      <svg
        className="board-pins"
        ref={pins}
        data-of="zone"
        aria-hidden="true"
      />
      {BOARD.map((pin) => (
        <svg
          key={pin.id}
          className="board-pins"
          data-of={pin.id}
          aria-hidden="true"
        />
      ))}
    </div>
  );
}
