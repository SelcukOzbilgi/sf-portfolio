import { useEffect, useRef, useState } from "react";
import { BoardFolder } from "@/components/board";
import { ACT_MS, type Act, PetCat } from "@/components/istanbul/pet-cat";
import { Linked } from "@/components/linked";
import { Page } from "@/components/page";
import { revealItem } from "@/components/reveal";
import { Rule } from "@/components/sketch";
import { Surfer } from "@/components/surfer";
import { GlobePolaroids } from "@/components/ui/cobe-globe-polaroids";
import { SLICES, showDate } from "@/content/life";
import { PLACES } from "@/content/travel";
import { shuffleText } from "@/utils/shuffle-text";

/*
 * slices of life: short notes and longer posts, newest first (they live in
 * content/life.ts), and at the bottom of the pile the cat from the front
 * page, sitting down for once. she can be petted: each pet she says
 * something (on the chip over her) and does a little something to go with it.
 * beside the slices, a folder that opens the board (components/board), and
 * on the other side a globe with polaroids pinned to places (content/travel).
 */

// what she can say, each with what she does as she says it (the acts are in
// istanbul/pet-cat.tsx and page.css). one is picked at random per pet, never
// the same one twice running
const SAYS: readonly { text: string; act: Act }[] = [
  { text: "mrrp.", act: "flick" },
  { text: "mrrrrp?", act: "look" },
  { text: "mrrm.", act: "groom" },
  { text: "meow?", act: "tilt" },
  { text: "mrow.", act: "stretch" },
  { text: "mew!", act: "hop" },
  { text: "meep.", act: "pounce" },
  { text: "nya~", act: "spin" },
  { text: "prrr…", act: "knead" },
  { text: "*slow blink*", act: "blink" },
];
const BACK_MS = 2400; // after the act, until the chip goes back to the hint

/** any one but the last one said */
const pick = (last: number) => {
  const k = Math.floor(Math.random() * (SAYS.length - 1));
  return last >= 0 && k >= last ? k + 1 : k;
};

const still = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function PetTheCat() {
  // which line she last said, for the screen reader and to avoid repeats
  const [said, setSaid] = useState(-1);
  const [act, setAct] = useState<Act | null>(null);
  const chip = useRef<HTMLSpanElement>(null);
  const run = useRef<{
    last: number;
    busy: boolean; // in the middle of an act
    queued: boolean; // petted again meanwhile: one more act after this one
    stop: () => void;
    done?: ReturnType<typeof setTimeout>;
    back?: ReturnType<typeof setTimeout>;
  }>({ last: -1, busy: false, queued: false, stop: () => {} });

  // the chip shuffles from whatever it shows into the new words, as the
  // front page's does when the email is copied
  const say = (to: string) => {
    const el = chip.current;
    if (!el) return;
    run.current.stop();
    run.current.stop = shuffleText(
      (shown) => {
        el.dataset.says = shown;
      },
      el.dataset.says ?? "",
      to,
      360,
    );
  };

  const play = () => {
    const r = run.current;
    const k = pick(r.last);
    r.last = k;
    setSaid(k);
    setAct(SAYS[k].act);
    say(SAYS[k].text);
    // with motion turned down there's nothing to wait for
    const ms = still() ? 0 : ACT_MS[SAYS[k].act];
    r.busy = ms > 0;
    clearTimeout(r.done);
    r.done = setTimeout(() => {
      r.busy = false;
      if (r.queued) {
        r.queued = false;
        play();
      }
    }, ms + 40);
    clearTimeout(r.back);
    r.back = setTimeout(() => {
      say("");
      setAct(null);
    }, ms + BACK_MS);
  };

  // an act is never cut short: a pet in the middle of one waits for it to
  // end (and more pets meanwhile still make just the one)
  const pet = () => {
    if (run.current.busy) run.current.queued = true;
    else play();
  };

  useEffect(
    () => () => {
      run.current.stop();
      clearTimeout(run.current.done);
      clearTimeout(run.current.back);
    },
    [],
  );

  return (
    <div className="pet">
      <button
        type="button"
        className="pet-cat"
        aria-label="Pet the cat"
        onClick={pet}
        // holding enter or space down repeats the click; one pet per press
        onKeyDown={(e) => {
          if (e.repeat && (e.key === "Enter" || e.key === " "))
            e.preventDefault();
        }}
      >
        <span className="pet-chip" ref={chip} aria-hidden="true" />
        <PetCat act={act} className="pet-drawing" />
      </button>
      <output className="sr-only">
        {said >= 0 ? `The cat says ${SAYS[said].text}` : ""}
      </output>
    </div>
  );
}

export default function LifePage() {
  const main = useRef<HTMLDivElement>(null);

  // where the globe starts when it sits beside the slices: level with the
  // first titled post (the css reads --globe-top; under the slices it's
  // unused). measured again whenever the column changes size.
  useEffect(() => {
    const box = main.current;
    const mark =
      box?.querySelector<HTMLElement>(".slice h2") ??
      box?.querySelector<HTMLElement>(".slices");
    if (!box || !mark) return;
    const place = () => {
      const top =
        mark.getBoundingClientRect().top - box.getBoundingClientRect().top;
      box.style.setProperty("--globe-top", `${Math.round(top)}px`);
    };
    place();
    const sized = new ResizeObserver(place);
    sized.observe(box);
    return () => {
      sized.disconnect();
      box.style.removeProperty("--globe-top");
    };
  }, []);

  return (
    <Page lead="Slices of" name="life." className="life" beside={<Surfer />}>
      <div className="life-main" ref={main}>
        <BoardFolder />
        {SLICES.length === 0 ? (
          <p {...revealItem(0, "tx part", true)}>
            Nothing here yet. The first slice is coming.
          </p>
        ) : (
          <ol className="slices part">
            {SLICES.map((slice, i) => (
              <li
                key={`${slice.date}-${i}`}
                {...revealItem(i, "slice")}
                data-kind={slice.kind}
                data-sample={slice.sample ? "" : undefined}
              >
                {i > 0 ? <Rule seed={5 + i * 4} /> : null}
                <p className="slice-when">
                  <time dateTime={slice.date}>{showDate(slice.date)}</time>
                  <span>{slice.kind}</span>
                </p>
                {slice.title ? <h2 className="tx">{slice.title}</h2> : null}
                {slice.body.map((para, k) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: fixed copy
                  <p key={k} className="tx">
                    <Linked text={para} seed={211 + i * 5 + k * 7} />
                  </p>
                ))}
              </li>
            ))}
          </ol>
        )}
        {PLACES.length > 0 ? (
          <aside className="life-globe" aria-label="Places">
            <div className="life-globe-stick">
              <GlobePolaroids markers={PLACES} />
              <ul className="sr-only">
                {PLACES.map((place) => (
                  <li key={place.id}>
                    {place.caption}, {place.country}
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        ) : null}
      </div>
      <PetTheCat />
    </Page>
  );
}
