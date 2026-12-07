import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Image from "next/image";
import { type CSSProperties, useEffect, useId, useRef } from "react";

/*
 * a timeline that slides sideways as you scroll. adapted from Efe's
 * "Timeline" component (Hyperiux Vault): no tailwind, the site's ink and
 * cobalt, one list in date order, and sizes worked out from how many stops
 * there are instead of a table for seven.
 *
 * the server renders a plain list, oldest first (scroll-timeline.css). in a
 * browser with scripts and motion left on, the effect arms the section and
 * it turns into a runway: a box sticks mid-window while the page scrolls
 * past it, the track inside slides left from the column's left edge, the
 * line along the middle grows, and as each
 * stop comes in its stem draws, its dot pops and its lines rise out of a
 * mask (gsap ScrollTrigger + SplitText, everything scrubbed to the scroll).
 * stops alternate above and below the line. with motion turned down it
 * stays the plain list.
 *
 * gsap only ever runs in the effect, inside a gsap.matchMedia that is
 * reverted on the way out: the triggers die, the splits go back to plain
 * text, so leaving the page and coming back starts clean.
 */

export type TimelineStop = {
  /** as it should read: "2024–present", "Now" */
  when: string;
  title: string;
  text: string;
  /** a made-up entry, in pencil grey */
  sample?: boolean;
};

// motion only where it's left on; the two sizes split at 600px with no gap
// between them. whichever matches is written on the section as data-motion,
// and everything in scroll-timeline.css that moves hangs off that
const WIDE = "(width >= 600px) and (prefers-reduced-motion: no-preference)";
const NARROW = "(width < 600px) and (prefers-reduced-motion: no-preference)";

export function ScrollTimeline({
  title,
  period,
  stops,
  image,
}: {
  title: string;
  /** under the line at the start, e.g. "2021 – now" */
  period?: string;
  /** oldest first: the list is read in this order */
  stops: readonly TimelineStop[];
  image?: { src: string; alt: string } | null;
}) {
  const titleId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const track = trackRef.current;
    if (!section || !track) return;
    gsap.registerPlugin(ScrollTrigger, SplitText);

    const mm = gsap.matchMedia();
    mm.add({ wide: WIDE, narrow: NARROW }, (context) => {
      const wide = Boolean(context.conditions?.wide);
      const stick = section.querySelector<HTMLElement>(".st-stick");
      if (!stick) return;
      section.dataset.motion = wide ? "wide" : "narrow";

      // on a tall window the middle can be lower than where the section
      // sits on the page; the box never sticks lower than that, so it opens
      // in place and the slide starts at the column's edge, not before
      // and on a window taller than the page around the timeline, the page
      // is let out at the bottom so there is scroll enough to finish the
      // slide and let the box go
      const page = section.closest<HTMLElement>(".v2.page");
      const cap = () => {
        const top = section.getBoundingClientRect().top + window.scrollY;
        section.style.setProperty("--cap", `${top}px`);
        const stuck = Number.parseFloat(getComputedStyle(stick).top) || 0;
        const pinned = section.offsetHeight - stick.offsetHeight;
        page?.style.setProperty(
          "min-height",
          `${window.innerHeight + top - stuck + pinned}px`,
        );
      };
      cap();
      ScrollTrigger.addEventListener("refreshInit", cap);

      // the box sticks at its css top and lets go when the section's end
      // reaches it: the slide runs over exactly that stretch of scroll
      const stuckAt = () => Number.parseFloat(getComputedStyle(stick).top) || 0;
      const slide = gsap.to(track, {
        x: () => -(track.scrollWidth - section.clientWidth),
        ease: "none",
        scrollTrigger: {
          trigger: section,
          start: () => `top ${stuckAt()}px`,
          end: () => `+=${section.offsetHeight - stick.offsetHeight}`,
          scrub: true,
          invalidateOnRefresh: true,
        },
      });

      const run = slide.scrollTrigger;
      if (!run) return;

      // the line grows from as the section comes in to the end of the slide;
      // the dot at its tip only shows once there is a line to be the tip of
      const line = section.querySelector(".st-line");
      const tip = section.querySelector(".st-axis-dot:last-child");
      if (line && tip) {
        gsap
          .timeline({
            scrollTrigger: {
              trigger: section,
              start: "top 75%",
              end: () => run.end,
              scrub: true,
            },
          })
          .fromTo(
            line,
            { width: "0%" },
            { width: "97%", ease: "none", duration: 1 },
            0,
          )
          .fromTo(
            tip,
            { autoAlpha: 0 },
            { autoAlpha: 1, duration: 0.02 },
            0.01,
          );
      }

      // each stop: its stem and dot, then its lines rising, while it slides
      // from near the window's right edge to a little left of the middle
      // (measured, so it holds for any number of stops and any width). the
      // last ones finish by the end of the slide, before the box lets go
      const [enter, settle] = wide ? [0.85, 0.45] : [0.95, 0.4];
      const reveal = (item: HTMLElement) => {
        const width = section.clientWidth;
        const travel = Math.max(track.scrollWidth - width, 1);
        const left =
          item.getBoundingClientRect().left -
          track.getBoundingClientRect().left;
        const done = Math.min((left - settle * width) / travel, 1);
        const begin = Math.min((left - enter * width) / travel, done - 0.25);
        const at = (p: number) => run.start + p * (run.end - run.start);
        return { start: () => at(begin), end: () => at(done) };
      };
      const splits: SplitText[] = [];
      for (const item of section.querySelectorAll<HTMLElement>(".st-item")) {
        const stem = item.querySelector(".st-stem-line");
        const dot = item.querySelector(".st-stem-dot");
        const texts = item.querySelectorAll(".st-split");
        splits.push(
          SplitText.create(texts, {
            type: "lines",
            mask: "lines",
            tag: "span",
            // .st-ln and .st-ln-mask: made blocks in the css, so they move
            linesClass: "st-ln",
            // the words stay whole in the lines, so they read as written
            aria: "none",
            autoSplit: true,
            onSplit: (self) => {
              const tl = gsap.timeline({
                scrollTrigger: {
                  trigger: section,
                  start: () => reveal(item).start(),
                  end: () => reveal(item).end(),
                  scrub: true,
                },
              });
              tl.fromTo(stem, { scaleY: 0 }, { scaleY: 1, duration: 0.4 }, 0)
                .fromTo(dot, { scale: 0 }, { scale: 1, duration: 0.4 }, 0)
                .from(
                  self.lines,
                  {
                    yPercent: 100,
                    duration: 1,
                    stagger: 0.02,
                    ease: "power2.out",
                  },
                  0.2,
                );
              return tl;
            },
          }),
        );
      }

      // the page above can still change height (fonts, pictures)
      let live = true;
      document.fonts.ready.then(() => live && ScrollTrigger.refresh());

      return () => {
        live = false;
        ScrollTrigger.removeEventListener("refreshInit", cap);
        section.style.removeProperty("--cap");
        page?.style.removeProperty("min-height");
        for (const split of splits) split.revert();
        delete section.dataset.motion;
      };
    });
    return () => mm.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="st"
      aria-labelledby={titleId}
      style={{ "--n": stops.length } as CSSProperties}
    >
      <div className="st-stick">
        <div className="st-track fade" ref={trackRef}>
          <div className="st-image" aria-hidden={image ? undefined : true}>
            {image ? (
              <Image src={image.src} alt={image.alt} fill sizes="30vw" />
            ) : null}
          </div>
          <div className="st-rail">
            <h2 id={titleId} className="tx st-title">
              {title}
            </h2>
            {period ? <p className="st-period">{period}</p> : null}
            <span className="st-axis" aria-hidden="true">
              <i className="st-axis-dot" />
              <i className="st-line" />
              <i className="st-axis-dot" />
            </span>
            <ol className="st-items">
              {stops.map((stop, i) => (
                <li
                  // biome-ignore lint/suspicious/noArrayIndexKey: fixed list
                  key={i}
                  className="st-item"
                  data-side={i % 2 ? "below" : "above"}
                  data-sample={stop.sample ? "" : undefined}
                  style={{ "--i": i } as CSSProperties}
                >
                  <span className="st-stem" aria-hidden="true">
                    <i className="st-stem-dot" />
                    <i className="st-stem-line" />
                  </span>
                  <div className="st-text">
                    <h3 className="tx st-when">
                      <span className="st-split">{stop.when}</span>
                    </h3>
                    <p className="tx st-what">
                      <span className="st-split">{stop.title}</span>
                    </p>
                    <p className="tx st-note">
                      <span className="st-split">{stop.text}</span>
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
