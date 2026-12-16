/*
 * the board's audio, and what it's doing. the element is made the first
 * time a photo is played (so nothing is fetched with the page), then reused.
 * every play() — the first song and every swap — is called straight from
 * the press or the drop that asked for it, never after a fade, so phones
 * that only allow sound after a tap let it through.
 *
 * where the volume can be set, a new song fades in over a quarter second
 * while the old one fades out on a second element (two at most). phones
 * that ignore the volume (iPhones) keep one element and just switch: the
 * old song stops the moment the new one is asked for. a hidden tab pauses
 * it (and lets go of anything still fading out), and showing the tab again
 * picks it back up.
 *
 * the end of a song (these are 30 s previews) is on purpose: over its last
 * END_S seconds it fades to silence (where the volume can be set; an iPhone
 * plays it out and stops), and then it's simply "ended". it never loops and
 * nothing plays after it on its own (Apple's preview terms): another go is
 * a tap on "play again".
 */

export type SongState =
  | "idle"
  | "loading"
  | "playing"
  | "paused"
  | "ended"
  | "error";

export type Meta = { title: string; artist: string; artwork?: string };

const FADE_MS = 250;
/** a pause ducks the sound out over this long, and going on fades it back
 * in over the same */
const DUCK_MS = 150;
/** the last seconds of a song, faded to silence (and the record slows) */
export const END_S = 2.5;

/** how much of the wanted song's level is left this close to its end:
 * 1 until its last END_S seconds, then down to 0 on a curve that sounds
 * even (an unknown length is never near its end) */
export const endLevel = (at: number, of: number) => {
  if (!(of > 0)) return 1;
  const r = Math.min(1, Math.max(0, (of - at) / END_S));
  return r * r;
};

export type Player = ReturnType<typeof createPlayer>;

export function createPlayer(on: {
  state: (s: SongState) => void;
  /** how far through it is: seconds in, and how long it is (0 if unknown) */
  time: (at: number, of: number) => void;
}) {
  // the element playing (or about to play) the wanted song
  let el: HTMLAudioElement | null = null;
  // every element made: one, or two where songs cross-fade
  const pool: HTMLAudioElement[] = [];
  // the volume can't be set here (an iPhone): no fades, one element
  let fixed = false;
  // songs on their way out: each one's `finish` lets go of it at once
  const leaving = new Map<HTMLAudioElement, () => void>();
  // which song is wanted: anything from an older one is ignored
  let token = 0;
  // which request put the element's current src there: the element's
  // events, its play() and its fallbacks only count while that's `token`
  let loaded = -1;
  let state: SongState = "idle";
  // the wanted song's fade-in, 0–1 (its end fades on top of this)
  let level = 1;
  let fading = 0;
  let ticking = 0;
  let hiddenPause = false;
  // a pause on its way down: `finish` pauses the element now
  let ducking: { finish: () => void; cancel: () => void } | null = null;
  // where else the wanted song can come from, if this one won't play
  let rest: string[] = [];

  const length = (a: HTMLAudioElement) =>
    Number.isFinite(a.duration) ? a.duration : 0;

  /** where the wanted song is, said again (the bar, the clock, the arm) */
  const here = () => {
    const a = el;
    if (a?.hasAttribute("src") && loaded === token)
      on.time(a.currentTime, length(a));
  };

  const set = (s: SongState) => {
    if (s === state) return;
    state = s;
    // (every change says where the song is, so a stopped clock is always
    // the song's own place, never one left over from an earlier frame)
    if (s !== "idle") here();
    on.state(s);
    if (s === "playing") tick();
  };

  /** the one place the wanted song's volume is set: its fade-in times how
   * much is left before its end. (never a song fading out, which has its
   * own fade; never where the volume is fixed) */
  const loud = () => {
    const a = el;
    if (!a || fixed || leaving.has(a)) return;
    a.volume = level * endLevel(a.currentTime, length(a));
  };

  // the bar moves (and the end fades) every frame while it plays
  const tick = () => {
    if (ticking) return;
    const step = () => {
      ticking = 0;
      if (!el || state !== "playing") return;
      loud();
      on.time(el.currentTime, length(el));
      ticking = requestAnimationFrame(step);
    };
    ticking = requestAnimationFrame(step);
  };

  // (a frame can be stamped a little before the fade began)
  const progress = (t: number, t0: number) =>
    Math.min(1, Math.max(0, (t - t0) / FADE_MS));

  /** the wanted song comes up from silence */
  const fadeIn = (ms = FADE_MS) => {
    cancelAnimationFrame(fading);
    fading = 0;
    const a = el;
    if (!a || fixed) return;
    const from = level;
    const t0 = performance.now();
    const step = (t: number) => {
      // (only while it's still the wanted song's element)
      if (a !== el) {
        fading = 0;
        return;
      }
      const k = Math.min(1, Math.max(0, (t - t0) / ms));
      level = from + (1 - from) * k;
      loud();
      fading = k < 1 ? requestAnimationFrame(step) : 0;
    };
    fading = requestAnimationFrame(step);
  };

  const stopNow = (a: HTMLAudioElement) => {
    a.pause();
    a.removeAttribute("src");
    a.load();
  };

  /** a song that's no longer wanted fades out, then lets go of its file.
   * (on a timer too: frames stop in a hidden tab, and the song mustn't
   * carry on there) */
  const retire = (a: HTMLAudioElement) => {
    if (leaving.has(a) || !a.hasAttribute("src")) return;
    if (a.paused || fixed || document.hidden) return stopNow(a);
    let raf = 0;
    const finish = () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      leaving.delete(a);
      stopNow(a);
    };
    const timer = window.setTimeout(finish, FADE_MS + 50);
    const from = a.volume;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = progress(t, t0);
      a.volume = from * (1 - k);
      if (k < 1) raf = requestAnimationFrame(step);
      else finish();
    };
    raf = requestAnimationFrame(step);
    leaving.set(a, finish);
  };

  /** everything still fading out stops now */
  const letGo = () => {
    for (const finish of [...leaving.values()]) finish();
  };

  const media = (meta: Meta | null) => {
    if (!("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.metadata = meta
        ? new MediaMetadata({
            title: meta.title,
            artist: meta.artist,
            album: "the board",
            artwork: meta.artwork
              ? [{ src: meta.artwork, sizes: "300x300", type: "image/jpeg" }]
              : [],
          })
        : null;
    } catch {
      // (no MediaMetadata here: nothing to show on the lock screen)
    }
  };

  const make = () => {
    const a = new Audio();
    a.preload = "none";
    if (!pool.length) {
      // (an iPhone reads its volume back as 1 whatever it's set to)
      a.volume = 0.5;
      fixed = a.volume !== 0.5;
      a.volume = 1;
    }
    // each one only counts while it's the wanted song's element and that
    // song is still wanted (not one fading out after a swap or a stop)
    const mine = () =>
      a === el && a.hasAttribute("src") && loaded === token && state !== "idle";
    // (not while a pause is on its way down: the listener's pause wins over
    // a play() that only got going after it)
    a.addEventListener(
      "playing",
      () => mine() && !(state === "paused" && ducking) && set("playing"),
    );
    a.addEventListener(
      "waiting",
      () => mine() && state === "playing" && set("loading"),
    );
    a.addEventListener("ended", () => {
      if (!mine()) return;
      on.time(a.duration || 0, a.duration || 0);
      set("ended");
    });
    a.addEventListener("error", () => mine() && fail(a.src));
    a.addEventListener("pause", () => {
      if (mine() && !a.ended && state === "playing") set("paused");
    });
    a.addEventListener("durationchange", () => {
      if (mine()) on.time(a.currentTime, a.duration || 0);
    });
    pool.push(a);
    return a;
  };

  /** this source won't play: the next one, or a calm "not found" */
  const fail = (src: string) => {
    const a = el;
    // (each source fails once: the error and the refused play() both say so;
    // and only the wanted song falls back. it's the element the tap already
    // started, so a phone lets it try again)
    if (!a || a.src !== src || loaded !== token) return;
    const next = rest.shift();
    if (!next) {
      // (nothing to show on the lock screen for a song that won't play)
      media(null);
      return set("error");
    }
    a.src = next;
    start(token);
  };

  /** play from where it is; a refusal (no tap yet, or no file) is a state */
  const start = (t: number, ms = FADE_MS) => {
    const a = el;
    if (!a) return;
    // (a song asked for, or falling back, with the tab hidden waits for it to
    // be shown)
    if (document.hidden) {
      hiddenPause = true;
      return;
    }
    const src = a.src;
    const current = () => a === el && t === token && loaded === t;
    a.play()
      .then(() => {
        // (paused again before it got going: it stays silent)
        if (current() && state !== "paused") fadeIn(ms);
      })
      .catch((e: unknown) => {
        if (!current()) return;
        const name = e instanceof DOMException ? e.name : "";
        // held back by a hidden tab before it began: still "starting…" (it
        // starts when the tab is shown), not "paused"
        if (name === "AbortError" && hiddenPause) return;
        // not allowed (no tap: a fallback or a return to the tab the phone
        // refused), or paused before it began: waits calmly for a tap on
        // "play"
        if (name === "NotAllowedError" || name === "AbortError") set("paused");
        else fail(src);
      });
  };

  const onVisible = () => {
    // (whatever is fading out stops now: frames don't run in a hidden tab)
    if (document.hidden) letGo();
    const a = el;
    if (!a) return;
    const wanted = a.hasAttribute("src") && loaded === token;
    if (document.hidden) {
      // (still loading counts: it mustn't start in a tab nobody is looking at)
      if (wanted && (state === "playing" || state === "loading")) {
        hiddenPause = true;
        a.pause();
      }
    } else if (hiddenPause) {
      hiddenPause = false;
      if (wanted && a.paused) start(token);
    }
  };
  document.addEventListener("visibilitychange", onVisible);

  return {
    /** what the song is doing now (the board asks this when pressed: its
     * own copy is a render behind) */
    state: () => state,

    /** a song from the start, from the first of its sources that plays.
     * it starts right here, in the tap or the drop: whatever was playing
     * fades out on the other element, or (volume fixed) just stops */
    play(sources: readonly string[], meta: Meta) {
      const t = ++token;
      hiddenPause = false;
      ducking?.cancel();
      set("loading");
      on.time(0, 0);
      media(meta);
      cancelAnimationFrame(fading);
      fading = 0;
      let a = el ?? make();
      const sounding = (a.hasAttribute("src") && !a.paused) || leaving.has(a);
      if (sounding && !fixed) {
        retire(a);
        a = pool.find((b) => b !== a) ?? make();
      }
      // (an element still fading out from before is let go of first)
      leaving.get(a)?.();
      el = a;
      // the old song's fallbacks are no longer wanted
      rest = sources.slice(1);
      loaded = t;
      // (never looping: one play-through, then "ended")
      a.loop = false;
      a.src = sources[0] ?? "";
      level = 0;
      if (!fixed) a.volume = 0;
      start(t);
    },

    /** held where it is (the press on pause): the sound ducks out over
     * DUCK_MS, then the element pauses there. (volume fixed, or a hidden
     * tab: it just stops.) the state is "paused" at once */
    pause() {
      const a = el;
      if (!a?.hasAttribute("src") || loaded !== token) return;
      if (state !== "playing" && state !== "loading") return;
      // (a pause is the listener's own: the tab coming back doesn't undo it)
      hiddenPause = false;
      cancelAnimationFrame(fading);
      fading = 0;
      set("paused");
      ducking?.cancel();
      if (fixed || document.hidden || a.paused) {
        a.pause();
        return;
      }
      const from = level;
      const t0 = performance.now();
      let raf = 0;
      const stop = () => {
        cancelAnimationFrame(raf);
        clearTimeout(timer);
        ducking = null;
      };
      const finish = () => {
        stop();
        if (a !== el || state !== "paused") return;
        a.pause();
        // (held: the clock, the bar and the arm say exactly where)
        here();
      };
      // (on a timer too: frames stop in a hidden tab)
      const timer = window.setTimeout(finish, DUCK_MS + 50);
      const step = (t: number) => {
        const k = Math.min(1, Math.max(0, (t - t0) / DUCK_MS));
        level = from * (1 - k);
        loud();
        if (k < 1) raf = requestAnimationFrame(step);
        else finish();
      };
      raf = requestAnimationFrame(step);
      ducking = { finish, cancel: stop };
    },

    /** after a refusal, a pause or the end: again, from a tap (after the
     * end, the same preview from its start; after a pause, from where it
     * was, fading back in over DUCK_MS) */
    resume() {
      const a = el;
      if (!a?.hasAttribute("src") || loaded !== token) return;
      const held = state === "paused";
      if (a.ended || state === "ended") {
        a.currentTime = 0;
        // (back at the start: the bar, the clock and the tonearm with it)
        on.time(0, length(a));
      }
      // (pressed again while it was still ducking out: it never stopped)
      if (ducking && !a.paused) {
        ducking.cancel();
        set("playing");
        fadeIn(DUCK_MS);
        return;
      }
      level = 0;
      if (!fixed) a.volume = 0;
      set("loading");
      start(token, held ? DUCK_MS : FADE_MS);
    },

    /** fade out (or, volume fixed, stop) and let go of the file */
    stop() {
      token++;
      hiddenPause = false;
      ducking?.cancel();
      rest = [];
      set("idle");
      on.time(0, 0);
      media(null);
      cancelAnimationFrame(fading);
      fading = 0;
      if (el) retire(el);
    },

    /** the board's gone: the song fades out (its timer still lets go of it),
     * and nothing listens any more */
    destroy() {
      this.stop();
      cancelAnimationFrame(ticking);
      document.removeEventListener("visibilitychange", onVisible);
    },
  };
}
