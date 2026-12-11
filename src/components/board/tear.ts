/*
 * the ticket's stub tears off (round 8x; round 8y: it always comes off).
 * the stub is the end of the ticket past the dotted line, its corner lifted
 * a little. take hold of it and pull, any way at all: the tear starts at
 * the end that's held and runs along the dots as far as it's pulled, the
 * holes giving one after another, the torn part swinging and curling away
 * while the rest holds on. under a third of the way (about 22px of
 * pull), or a quick flick, and it goes the rest of the way by itself; let
 * go of a small pull and it settles back. nothing is ever left half torn.
 *
 * torn off, the stub on the ticket is gone that instant (only the ticket's
 * torn edge is left) and the piece is in the hand: it follows it a moment,
 * then drifts down, fades and is taken out of the page. the ticket keeps
 * its torn edge (a used ticket) until a new song or a replay prints a new
 * one (reset). tearing a stopped song's ticket starts it again, as at the
 * door (onTear, inside the pointerup).
 *
 * only the stub tears: the credit and Apple's badge are on the ticket.
 * it's a bonus (the play and replay buttons do the same); with reduced
 * motion nothing moves: a pull far enough fades the stub out. mouse, pen
 * and touch alike; the stub takes the pointer as it's pressed and the
 * window follows it too (let go anywhere, even off the page, and it ends),
 * it keeps the touch to itself (no scrolling, no card picked up), and a
 * cancelled pointer puts it all back.
 */

import type { TearSound } from "@/components/board/tearsound";

/** px a press moves before it's a pull, and the least pull a flick tears */
const SLOP = 4;
const FLICK_MIN = 10;
/** px/ms at the let-go that make a pull a flick (it tears), or a whole
 * pull this quick (ms, press to let-go) */
const FLICK = 0.25;
const TUG_MS = 220;
/** how far the tear runs for a pull of the stub's height (×) */
const REACH = 1.1;
/** how much of the stub torn before the rest goes by itself */
const AUTO = 0.3;
/** torn off and still held: it follows the hand this long, then lets go */
const HOLD_MS = 650;
/** the dotted line: a hole every 5px, the first this far down */
const HOLE = 5;
const HOLE_FROM = 6.25;

export type Tear = {
  /** a new stub (a new song, or the same one again) */
  reset: () => void;
  destroy: () => void;
};

type Opts = {
  /** the stub's place on the ticket: what's held */
  tab: HTMLElement;
  /** the stub's paper: the part still on, and the part coming away */
  fixed: HTMLElement;
  flap: HTMLElement;
  /** the dotted line, and the ticket's torn edge beside it */
  perf: HTMLElement;
  edge: HTMLElement;
  /** the ticket (data-torn once the stub is gone) */
  ticket: HTMLElement;
  /** raised over the photos while the stub is out */
  host: HTMLElement;
  reduced: boolean;
  sound?: TearSound;
  /** torn off and let go of: inside the pointerup (it may play) */
  onTear: () => void;
};

type Mode = "idle" | "press" | "tear" | "auto" | "free" | "drift" | "back";

/** a torn line down the stub's height: at each point, how far the
 * ticket's fibres stick out, and how far they bit into the stub */
function fibres(h: number) {
  const pts: [number, number, number][] = [];
  for (let y = 0; y <= h; y += 0.8 + Math.random() * 1.4) {
    // (where a hole was: a little round bite, not fibres)
    const inHole = (((y - HOLE_FROM + 1.25) % HOLE) + HOLE) % HOLE < 2.5;
    const long = Math.random() < 0.08 ? 1.6 : 0;
    pts.push([
      y,
      inHole ? 0.3 + Math.random() * 0.5 : 0.8 + Math.random() * 1.8 + long,
      inHole ? 0.2 : Math.random() * 1.4,
    ]);
  }
  pts.push([h, 1, 0.5]);
  return pts;
}

export function createTear(o: Opts): Tear {
  const { tab, fixed, flap, perf, edge, ticket, host } = o;
  let mode: Mode = "idle";
  let id: number | null = null;
  let sx = 0;
  let sy = 0;
  let dx = 0;
  let dy = 0;
  // the last moments of the pull: how fast it was going when let go
  let trail: [number, number, number][] = [];
  let downT = 0;
  // torn from the top (held in its upper half) or from the bottom
  let top = true;
  let h = 0;
  let w = 0;
  // how much of it is torn (0–1), and how far it's swung away (0–1)
  let p = 0;
  let pull = 0;
  let line: [number, number, number][] = [];
  let holes = 0;
  // torn off: the piece in the hand (the stub as it came away, out of the
  // ticket), how far it's moved with the hand, and turned
  let piece: HTMLElement | null = null;
  let fx = 0;
  let fy = 0;
  let turn = 0;
  let lastT = 0;
  let lastP = 0;
  let raf = 0;
  let fade: Animation | null = null;
  let torn = false;
  // a pull just ended: the click after it isn't one
  let swallow = false;

  const holeCount = (front: number) => {
    let n = 0;
    for (let y = HOLE_FROM; y < h - 3; y += HOLE) {
      if ((top ? y : h - y) < front) n += 1;
    }
    return n;
  };

  /** the flap: from the held end to the tear's front, its torn side
   * bitten, its other edges as they were */
  const flapClip = (front: number) => {
    const pts: string[] = [];
    if (top) {
      pts.push(`${w + 2}px -2px`, "0 -2px");
      for (const [y, , bite] of line)
        if (y <= front) pts.push(`${bite.toFixed(2)}px ${y.toFixed(2)}px`);
      pts.push(`0 ${front}px`, `${w + 2}px ${front}px`);
    } else {
      const from = h - front;
      pts.push(`${w + 2}px ${h + 2}px`, `0 ${h + 2}px`);
      for (let i = line.length - 1; i >= 0; i--) {
        const [y, , bite] = line[i];
        if (y >= from) pts.push(`${bite.toFixed(2)}px ${y.toFixed(2)}px`);
      }
      pts.push(`0 ${from}px`, `${w + 2}px ${from}px`);
    }
    return `polygon(${pts.join(",")})`;
  };

  /** the ticket's torn edge, as far as the tear has gone */
  const edgeClip = (front: number) => {
    const a = top ? 0 : h - front;
    const b = top ? front : h;
    const pts = [`0 ${a}px`];
    for (const [y, fibre] of line)
      if (y >= a && y <= b)
        pts.push(`${(2 + fibre).toFixed(2)}px ${y.toFixed(2)}px`);
    pts.push(`0 ${b}px`);
    return `polygon(${pts.join(",")})`;
  };

  /** the flap (or the piece, once off) swung, curled and moved */
  const pose = (el: HTMLElement) => {
    const front = Math.min(h, p * h);
    el.style.transformOrigin = `0 ${top ? front : h - front}px`;
    const swing = (top ? 1 : -1) * (4 + 30 * p) * pull;
    const curl = 40 * p * pull;
    const off = piece
      ? `translate(${fx.toFixed(1)}px,${fy.toFixed(1)}px) `
      : "";
    el.style.transform = `${off}rotate(${(swing + turn).toFixed(2)}deg) perspective(320px) rotateY(${(-curl).toFixed(2)}deg)`;
    el.style.setProperty("--curl", (p * pull).toFixed(3));
  };

  /** the tear p of the way along, the flap swung away `pull` of its way */
  const draw = () => {
    if (piece) {
      pose(piece);
      return;
    }
    const front = Math.min(h, p * h);
    fixed.style.clipPath = top
      ? `inset(${front}px 0 0 0)`
      : `inset(0 0 ${front}px 0)`;
    const gone = Math.max(0, front - 5);
    perf.style.clipPath = top
      ? `inset(${gone}px 0 0 0)`
      : `inset(0 0 ${gone}px 0)`;
    edge.style.clipPath = edgeClip(front);
    flap.style.clipPath = flapClip(front);
    pose(flap);
    // the holes it's gone through, a tick each
    const n = holeCount(front);
    for (let i = holes; i < n; i++) o.sound?.tick();
    holes = Math.max(holes, n);
  };

  const out = (on: boolean) => {
    if (on) {
      tab.dataset.tearing = "";
      host.dataset.tearing = "";
    } else {
      delete tab.dataset.tearing;
      delete host.dataset.tearing;
    }
  };

  /** the stub's own layers back to rest (hidden by data-torn, once torn) */
  const rest = () => {
    for (const el of [fixed, flap, perf, edge]) {
      el.style.clipPath = "";
      el.style.transform = "";
      el.style.transformOrigin = "";
      el.style.opacity = "";
      el.style.removeProperty("--curl");
    }
    if (torn) edge.style.clipPath = edgeClip(h);
  };

  /** nothing moving and nothing out: the stub on, or (torn) only the
   * ticket's torn edge */
  const clear = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    fade?.cancel();
    fade = null;
    piece?.remove();
    piece = null;
    out(false);
    delete tab.dataset.held;
    rest();
    p = 0;
    pull = 0;
    holes = 0;
    o.sound?.stop();
  };

  /** `f(t)` each frame for `ms` (t 0–1), then `done` */
  const animate = (ms: number, f: (t: number) => void, done: () => void) => {
    cancelAnimationFrame(raf);
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      f(t);
      if (t < 1) raf = requestAnimationFrame(step);
      else {
        raf = 0;
        done();
      }
    };
    raf = requestAnimationFrame(step);
  };

  /** torn off and let go: it drifts down, turning a little, fades, and is
   * taken out of the page */
  const drift = () => {
    const el = piece;
    if (!el) return;
    mode = "drift";
    o.sound?.stop();
    const x0 = fx;
    const y0 = fy;
    const r0 = turn;
    const side = top ? 1 : -1;
    animate(
      650,
      (t) => {
        fx = x0 + 14 * t;
        fy = y0 + 26 * t + 70 * t * t;
        turn = r0 + side * 18 * t;
        el.style.opacity = String(1 - t ** 1.6);
        draw();
      },
      () => {
        mode = "idle";
        clear();
      },
    );
  };

  /** held after it's off: it lets go by itself after a moment */
  const follow = () => {
    animate(
      HOLD_MS,
      () => {},
      () => {
        if (mode === "free") drift();
      },
    );
  };

  /** the tear's through: the stub on the ticket is gone this instant, and
   * the piece (the stub as it came away) is in the hand */
  const separate = () => {
    p = 1;
    pull = 1;
    draw();
    torn = true;
    ticket.dataset.torn = "";
    piece = flap.cloneNode(true) as HTMLElement;
    piece.classList.add("board-piece");
    tab.append(piece);
    // (the stub's own layers: at rest, and hidden by data-torn)
    delete tab.dataset.tearing;
    rest();
    fx = 0;
    fy = 0;
    turn = 0;
    sx += dx;
    sy += dy;
    dx = 0;
    dy = 0;
    mode = "free";
    draw();
  };

  /** the last of the tear goes by itself, quickly */
  const finish = () => {
    mode = "auto";
    if (o.reduced) return;
    const from = p;
    const fromPull = pull;
    animate(
      Math.max(60, (1 - from) * 260),
      (t) => {
        p = from + (1 - from) * (1 - (1 - t) ** 2);
        pull = fromPull + (1 - fromPull) * t;
        o.sound?.rip(0.8);
        draw();
      },
      () => {
        o.sound?.rip(0);
        separate();
        if (id === null) drift();
        else follow();
      },
    );
  };

  /** let go of before it was off: back on the ticket, whole */
  const back = () => {
    mode = "back";
    o.sound?.stop();
    const from = p;
    const fromPull = pull;
    animate(
      200,
      (t) => {
        const e = 1 - (1 - t) ** 3;
        p = from * (1 - e);
        pull = fromPull * (1 - e);
        draw();
      },
      () => {
        mode = "idle";
        clear();
      },
    );
  };

  /** how fast the pull was going at the end (px/ms): its quickest step
   * in the last tenth of a second */
  const speed = (now: number) => {
    const recent = trail.filter(([t]) => now - t <= 100);
    let v = 0;
    for (let i = 1; i < recent.length; i++) {
      const [t0, x0, y0] = recent[i - 1];
      const [t1, x1, y1] = recent[i];
      if (t1 > t0) v = Math.max(v, Math.hypot(x1 - x0, y1 - y0) / (t1 - t0));
    }
    return v;
  };

  function move(e: PointerEvent) {
    if (e.pointerId !== id) return;
    dx = e.clientX - sx;
    dy = e.clientY - sy;
    trail.push([e.timeStamp, e.clientX, e.clientY]);
    if (trail.length > 12) trail.shift();
    if (mode === "press") {
      if (Math.hypot(dx, dy) < SLOP) return;
      mode = "tear";
      line = fibres(h);
      holes = 0;
      lastT = e.timeStamp;
      lastP = 0;
      if (!o.reduced) out(true);
    }
    e.preventDefault();
    if (mode === "free") {
      fx = dx;
      fy = dy;
      turn = dx * 0.05;
      draw();
      return;
    }
    if (mode !== "tear") return;
    // pulled any way at all tears it: a short pull gets it going
    const d = Math.hypot(dx, dy);
    p = Math.min(1, d / (h * REACH));
    pull = Math.min(1, d / 10);
    if (o.reduced) {
      if (p >= AUTO) mode = "auto";
      return;
    }
    const dt = Math.max(1, e.timeStamp - lastT) / 1000;
    o.sound?.rip(Math.min(1, Math.max(0, p - lastP) / dt / 4));
    lastT = e.timeStamp;
    lastP = p;
    draw();
    if (p >= AUTO) finish();
  }

  function end(e: PointerEvent, cancelled: boolean) {
    if (e.pointerId !== id) return;
    id = null;
    listen(false);
    delete tab.dataset.held;
    try {
      tab.releasePointerCapture(e.pointerId);
    } catch {
      // released already
    }
    if (mode === "press") {
      mode = "idle";
      o.sound?.stop();
      return;
    }
    swallow = !cancelled;
    if (cancelled) {
      if (mode === "tear" || mode === "back") {
        // (a cancelled pointer: the stub back as it was, nothing torn)
        mode = "idle";
        clear();
      } else if (mode === "free") drift();
      // (still finishing: it drifts once it's off)
      return;
    }
    // a quick flick tears it, however short (not a slip of the hand)
    const d = Math.hypot(e.clientX - sx, e.clientY - sy);
    trail.push([e.timeStamp, e.clientX, e.clientY]);
    const flick =
      mode === "tear" &&
      d >= FLICK_MIN &&
      (speed(e.timeStamp) >= FLICK || e.timeStamp - downT <= TUG_MS);
    if (o.reduced) {
      if (mode !== "auto" && !flick) {
        mode = "idle";
        clear();
        return;
      }
      o.onTear();
      torn = true;
      fade = fixed.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 150,
      });
      fade.onfinish = () => {
        fade = null;
        ticket.dataset.torn = "";
        mode = "idle";
        clear();
      };
      return;
    }
    if (mode === "tear") {
      if (!flick) {
        back();
        return;
      }
      finish();
    }
    // torn off (or going): the song may start from here
    o.onTear();
    if (mode === "free") drift();
    // (still finishing: it drifts once it's off, the hand being gone)
  }

  function up(e: PointerEvent) {
    end(e, false);
  }
  function cancel(e: PointerEvent) {
    end(e, true);
  }

  /** the window follows the pointer while the stub is held */
  function listen(on: boolean) {
    if (on) {
      window.addEventListener("pointermove", move, true);
      window.addEventListener("pointerup", up, true);
      window.addEventListener("pointercancel", cancel, true);
    } else {
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", cancel, true);
    }
  }

  const down = (e: PointerEvent) => {
    if (torn || mode !== "idle" || id !== null) return;
    if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
    // (the stub keeps the press: no card behind it is picked up)
    e.stopPropagation();
    try {
      tab.setPointerCapture(e.pointerId);
    } catch {
      // not a real pointer: the window still follows it
    }
    o.sound?.prime();
    id = e.pointerId;
    sx = e.clientX;
    sy = e.clientY;
    dx = 0;
    dy = 0;
    trail = [[e.timeStamp, e.clientX, e.clientY]];
    downT = e.timeStamp;
    const box = tab.getBoundingClientRect();
    h = tab.clientHeight;
    w = tab.clientWidth;
    top = sy - box.top < box.height / 2;
    mode = "press";
    tab.dataset.held = "";
    listen(true);
  };
  const click = (e: MouseEvent) => {
    if (!swallow) return;
    swallow = false;
    e.preventDefault();
    e.stopPropagation();
  };
  const fresh = () => {
    swallow = false;
  };

  tab.addEventListener("pointerdown", fresh, true);
  tab.addEventListener("pointerdown", down);
  tab.addEventListener("click", click, true);

  return {
    reset() {
      id = null;
      listen(false);
      mode = "idle";
      const was = torn;
      torn = false;
      delete ticket.dataset.torn;
      clear();
      // (a new stub, printed on)
      if (was && !o.reduced) {
        fade = fixed.animate(
          [
            { opacity: 0, transform: "translateX(-5px)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 240, easing: "ease-out" },
        );
      }
    },
    destroy() {
      id = null;
      listen(false);
      mode = "idle";
      torn = false;
      clear();
      tab.removeEventListener("pointerdown", fresh, true);
      tab.removeEventListener("pointerdown", down);
      tab.removeEventListener("click", click, true);
    },
  };
}
