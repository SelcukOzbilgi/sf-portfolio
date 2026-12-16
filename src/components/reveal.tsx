import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import css from "./reveal.module.css";

/*
 * text that arrives the way it's written instead of all at once: each word
 * comes out of a soft blur a moment after the one before, as in the text
 * generate effect (aceternity ui, on 21st.dev), the stagger by word of
 * animbits' blur in text, and a long body or a list an item at a time as
 * it's scrolled to, as in wensity's text blur reveal. only the behaviour is
 * theirs: here it's css keyframes and a few lines of script, the site's own
 * type and ink.
 *
 * the words stay plain inline text, in the line as they were, spaces and
 * all, so a screen reader reads whole sentences and the lines wrap exactly
 * as before; a link, a drawing or the hopping dots arrive whole, in their
 * slot. every slot's delay is worked out here, as the page is made, so the
 * server's html already carries it and the opening plays from the first
 * paint, before any script. a page that opens mounts new text, and new
 * text plays again by itself; anything else (a hash, a language toggle)
 * leaves it be, since a block that has played is marked done.
 *
 *   const rv = reveal();
 *   const kids = <span className="tx">{rv.words("I'm a founder in")}</span>;
 *   <p {...rv.block()}>{kids}</p>      // after its contents: it counts them
 */

/*
 * the pace lives in reveal.module.css (.chain, .block, .p): how long a word
 * takes, the gap between words, the longest a block may take and how far a
 * block is written before the next one starts. the delays worked out here
 * are css expressions over those, so the pace is changed there alone.
 */

/** the number of words a run of text will be cut into */
export const countWords = (text: string) =>
  text.split(/\s+/).filter(Boolean).length;

/** when a block of n words that starts at `at` is mostly written */
const after = (at: string, n: number) =>
  `calc(${at} + var(--rv-chain) * (min(${Math.max(n - 1, 0)} * var(--rv-stagger), var(--rv-cap) - var(--rv-word)) + var(--rv-word)))`;

/** where each of a run of blocks starts, given their word counts */
export const chain = (counts: readonly number[], start = "0ms") => {
  const starts = [start];
  for (let i = 1; i < counts.length; i++)
    starts.push(after(starts[i - 1], counts[i - 1]));
  return starts;
};

/** the class that carries the pace, for an element that works out a start */
export const paced = css.chain;

type Style = CSSProperties & { [key: `--${string}`]: string | number };

const join = (...names: (string | false | undefined)[]) =>
  names.filter(Boolean).join(" ");

/** a running animation of ours (keyframe names are scoped, so: contains) */
const ours = (a: Animation) =>
  typeof CSSAnimation !== "undefined" &&
  a instanceof CSSAnimation &&
  a.animationName.includes("rv-");

/*
 * mark the block done once its animations have run out, so nothing plays
 * again when it's shown again: a language toggle swaps a block from
 * display: none, which would restart it. a block that isn't drawn at all
 * (the other language) has none, and is done straight away.
 */
const finish = (el: HTMLElement, subtree: boolean) => {
  const running = el.getAnimations({ subtree }).filter(ours);
  if (running.length === 0) {
    el.dataset.rv = "done";
    return;
  }
  // and look again: held text that's let go ends one animation (cancelled,
  // so settled) and starts another, which has to run out too
  Promise.allSettled(running.map((a) => a.finished)).then(() => {
    if (el.isConnected && el.dataset.rv !== "wait") finish(el, subtree);
  });
};

// module level, so the ref keeps one identity and react attaches it once
const settle = (el: HTMLElement | null) => {
  if (el && el.dataset.rv !== "done") finish(el, true);
};

/*
 * a run of words, each in its slot while it comes in. once they're all in
 * (or there's nothing to play: motion turned down, or not drawn) it's plain
 * text again, so a screen reader meets the sentence as one piece rather
 * than word by word. the words were plain inline spans, so nothing moves.
 */
function Words({ text, from }: { text: string; from: number }) {
  const [plain, setPlain] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    // held words let go end one animation and start another: look again
    const look = () => {
      if (!el.getAnimations({ subtree: true }).some(ours)) setPlain(true);
    };
    look();
    const later = () => queueMicrotask(look);
    el.addEventListener("animationend", later);
    el.addEventListener("animationcancel", later);
    return () => {
      el.removeEventListener("animationend", later);
      el.removeEventListener("animationcancel", later);
    };
  }, []);
  if (plain) return text;
  let k = from;
  return (
    <span ref={box}>
      {text.split(/(\s+)/).map((piece, i) =>
        piece === "" || piece.trim() === "" ? (
          piece
        ) : (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed text
            key={i}
            className={css.u}
            style={{ "--rv-i": k++ } as Style}
          >
            {piece}
          </span>
        ),
      )}
    </span>
  );
}

/**
 * has held text under el already begun writing itself (the fallback for a
 * script that came late, see reveal.module.css)? then it must be left to
 * finish: letting go now would hide words that are already in
 */
export const heldStarted = (el: Element) =>
  el.getAnimations({ subtree: true }).some((a) => {
    if (!(ours(a) && (a as CSSAnimation).animationName.includes("rv-held")))
      return false;
    const delay = Number(a.effect?.getTiming().delay ?? 0);
    return Number(a.currentTime ?? 0) >= delay;
  });

export type Reveal = {
  /** a run of text cut at its spaces, each word in its slot */
  words: (text: string) => ReactNode;
  /**
   * props for a piece that arrives whole: a link, a drawing, the dots.
   * soft for one that carries the ink texture as its own filter
   */
  unit: (
    className?: string,
    soft?: boolean,
  ) => { className: string; style: Style };
  /** where the block after this one starts: once its contents are made */
  next: () => string;
  /** props for the block itself, given once its contents are made */
  block: (
    className?: string,
    style?: Style,
  ) => {
    className: string;
    style: Style;
    ref: (el: HTMLElement | null) => void;
  };
};

/**
 * one block of text, its words and pieces in reading order.
 * at: when it starts, a css time (another block's next(), say)
 */
export function reveal(at = "0ms"): Reveal {
  let n = 0;
  return {
    words: (text) => {
      const from = n;
      n += countWords(text);
      return <Words text={text} from={from} />;
    },
    unit: (className, soft) => ({
      className: join(className, css.u, soft && css.soft),
      style: { "--rv-i": n++ },
    }),
    next: () => after(at, n),
    // a long block goes faster, so it's in by the cap
    block: (className, style) => ({
      className: join(className, css.block),
      style: {
        ...style,
        "--rv-at": at,
        "--rv-step":
          n > 1
            ? `min(var(--rv-stagger), (var(--rv-cap) - var(--rv-word)) / ${n - 1})`
            : "var(--rv-stagger)",
      },
      ref: settle,
    }),
  };
}

type Tag = "h1" | "h2" | "h3" | "p" | "span" | "div";

/** a heading or line of plain text, word by word */
export function RevealText({
  as: El = "p",
  text,
  at = "0ms",
  className,
  inner,
}: {
  as?: Tag;
  text: string;
  at?: string;
  className?: string;
  /** class for a span round the words (e.g. "tx", for the ink texture) */
  inner?: string;
}) {
  const rv = reveal(at);
  const words = rv.words(text);
  return (
    <El {...rv.block(className)}>
      {inner ? <span className={inner}>{words}</span> : words}
    </El>
  );
}

/*
 * a long body or a list, an item at a time: those on screen when the page
 * opens come in one after another, the rest wait until they're scrolled to.
 * an item that is a run of textured ink itself (p.tx) only fades, since a
 * blur would stand in for the texture while it ran. the watcher goes on one
 * element round all the items of a page (Page's column): it finds them at
 * any depth.
 */
export const watchItems = (el: HTMLElement | null) => {
  if (!el) return;
  const items = [...el.querySelectorAll<HTMLElement>(`.${css.p}`)];
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const io = new IntersectionObserver(
    (entries) => {
      const seen = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      seen.forEach((entry, k) => {
        const p = entry.target as HTMLElement;
        io.unobserve(p);
        p.style.setProperty("--rv-d", `calc(${k} * var(--rv-item-gap))`);
        delete p.dataset.rv;
        finish(p, false);
      });
    },
    { rootMargin: "0px 0px -6% 0px" },
  );

  const fold = window.innerHeight;
  for (const p of items) {
    if (p.dataset.rv) continue;
    if (p.getClientRects().length === 0) {
      p.dataset.rv = "done";
    } else if (p.getBoundingClientRect().top > fold) {
      p.dataset.rv = "wait";
      io.observe(p);
    } else {
      finish(p, false);
    }
  }

  return () => {
    io.disconnect();
    for (const p of items) if (p.dataset.rv === "wait") delete p.dataset.rv;
  };
};

/**
 * props for the i-th item of a body or list (see watchItems), for an item
 * drawn by a component of its own. soft for one that is textured ink itself
 */
export const revealItem = (
  i: number,
  className?: string,
  soft?: boolean,
): { className: string; style: Style } => ({
  className: join(className, css.p, soft && css.soft),
  style: { "--rv-i": i },
});

export type Paragraphs = {
  /** props for one paragraph (or figure), in reading order */
  item: (
    className?: string,
    soft?: boolean,
  ) => { className: string; style: Style };
  /** props for the body that holds them */
  block: (
    className?: string,
    style?: Style,
  ) => {
    className?: string;
    style: Style;
    ref: (el: HTMLElement | null) => (() => void) | undefined;
  };
};

/** a long body that comes in a paragraph at a time */
export function paragraphs(): Paragraphs {
  let n = 0;
  return {
    item: (className, soft) => revealItem(n++, className, soft),
    block: (className, style) => ({
      className,
      style: style ?? {},
      ref: watchItems,
    }),
  };
}
