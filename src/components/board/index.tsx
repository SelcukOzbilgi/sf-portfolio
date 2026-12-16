import { useEffect, useRef, useState } from "react";
import { Board, type Layout, type Places } from "@/components/board/board";
import { preloadPhotos } from "@/components/board/scenes";
import GlassFolder, {
  type FolderFile,
} from "@/components/ui/glass-folder-cards";
import { BOARD } from "@/content/board";
import { setPageCovered } from "@/utils/covered";

/*
 * a glass folder beside the slices on the life page, with a few photos
 * peeking out. pressed, it opens the board (board/board.tsx) over the
 * whole window as a modal dialog: the browser keeps focus inside it and
 * escape closes it; pressing outside the board, or the cross, does too.
 * the page underneath doesn't scroll meanwhile, and focus goes back to the
 * folder afterwards.
 *
 * the board itself is only put together once it's opened, so the page loads
 * nothing for it but the folder and the three small photos peeking out of
 * it (the board's own photos are fetched once someone reaches for the
 * folder: see reachFor). where each photo was put by hand
 * is kept (as a share of the sheet, so a resize keeps it) for the rest of
 * the tab's session, closed and opened again or reloaded; until one is
 * moved, they're laid out afresh for the window each time. the header's
 * "reset" forgets them. closing it (the cross, escape, or outside) fades it
 * away first, unless motion is reduced.
 */

const CLOSE_MS = 260;
const KEPT = "life-board-places";

/** where photos were put by hand, from this tab's session (or none) */
function readPlaces(): Places {
  try {
    const raw = JSON.parse(window.sessionStorage.getItem(KEPT) ?? "{}");
    const out: Places = {};
    if (raw && typeof raw === "object")
      for (const [id, at] of Object.entries(raw as Record<string, unknown>)) {
        const { x, y } = (at ?? {}) as { x?: unknown; y?: unknown };
        if (
          typeof x === "number" &&
          typeof y === "number" &&
          Number.isFinite(x) &&
          Number.isFinite(y)
        )
          out[id] = { x, y };
      }
    return out;
  } catch {
    return {};
  }
}

function savePlaces(places: Places) {
  try {
    if (Object.keys(places).length)
      window.sessionStorage.setItem(KEPT, JSON.stringify(places));
    else window.sessionStorage.removeItem(KEPT);
  } catch {
    // storage off or full: they're still kept while the page is open
  }
}

// the three photos tucked in it: the first board photos, as small square-ish
// crops made for the peek (public/board/photos/<id>-peek.webp, 276x284, so
// twice the size they're shown at; a few KB each). they're fetched at low
// priority, so they don't hold up the rest of the page
const TUCKED: FolderFile[] = BOARD.slice(0, 3).map((pin) => ({
  name: pin.caption,
  image: `/board/photos/${pin.id}-peek.webp`,
  imagePriority: "low",
}));

// the board's photos are fetched once someone reaches for the folder
// (a pointer over it, or focus on it), and on opening at the latest
const reachFor = () => preloadPhotos(BOARD);

export function BoardFolder() {
  const [open, setOpen] = useState(false);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [places, setPlaces] = useState<Places>({});
  const [reset, setReset] = useState(0);
  const [from, setFrom] = useState<{ x: number; y: number } | null>(null);
  // it's fading away (its song stops the moment that starts)
  const [closing, setClosing] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const shut = useRef<HTMLButtonElement>(null);

  const show = () => {
    reachFor();
    // the photos come out of the folder
    const r = wrap.current?.querySelector(".gf-root")?.getBoundingClientRect();
    setFrom(r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null);
    // laid out afresh for this window, unless one has been moved
    const kept = readPlaces();
    setPlaces(kept);
    if (!Object.keys(kept).length) setLayout(null);
    setOpen(true);
  };

  // shut it: fade it away first (the dialog stays modal meanwhile)
  const shutting = useRef(0);
  const requestClose = () => {
    const d = dialog.current;
    if (!d?.open || shutting.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      d.close();
      return;
    }
    d.dataset.closing = "";
    setClosing(true);
    // nothing on it answers while it fades (it unmounts when it's shut)
    d.querySelector(".board-wrap")?.setAttribute("inert", "");
    shutting.current = window.setTimeout(() => {
      shutting.current = 0;
      d.close();
    }, CLOSE_MS);
  };

  // showModal once the board is in the dialog; the page stops scrolling,
  // and its own loops (the surfer, the globe) rest under it (utils/covered)
  useEffect(() => {
    const d = dialog.current;
    if (!open || !d) return;
    if (!d.open) d.showModal();
    shut.current?.focus();
    const root = document.documentElement;
    const was = root.style.overflow;
    root.style.overflow = "hidden";
    setPageCovered(true);
    return () => {
      root.style.overflow = was;
      setPageCovered(false);
    };
  }, [open]);

  // and if the page goes while it's open
  useEffect(
    () => () => {
      window.clearTimeout(shutting.current);
      if (dialog.current?.open) dialog.current.close();
    },
    [],
  );

  // a pointer over the folder, or focus on it: the photos start coming
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    el.addEventListener("pointerenter", reachFor, { once: true });
    el.addEventListener("focusin", reachFor, { once: true });
    return () => {
      el.removeEventListener("pointerenter", reachFor);
      el.removeEventListener("focusin", reachFor);
    };
  }, []);

  // the folder's own button: it opens a dialog here, and focus comes back.
  // the folder itself stays shut, so its own aria-expanded (always false)
  // is made to say whether the board is open instead
  const hit = () => wrap.current?.querySelector<HTMLButtonElement>(".gf-hit");
  useEffect(() => {
    const button = hit();
    button?.setAttribute("aria-haspopup", "dialog");
    button?.setAttribute("aria-expanded", String(open));
  });

  const onClose = () => {
    window.clearTimeout(shutting.current);
    shutting.current = 0;
    if (dialog.current) delete dialog.current.dataset.closing;
    setClosing(false);
    setOpen(false);
    hit()?.focus();
  };

  const move = (id: string, x: number, y: number) => {
    setPlaces((was) => ({ ...was, [id]: { x, y } }));
    savePlaces({ ...readPlaces(), [id]: { x, y } });
  };

  // every photo back where the board lays it out (Board does the moving)
  const resetBoard = () => {
    setPlaces({});
    savePlaces({});
    setReset((n) => n + 1);
  };

  return (
    <div className="board-folder-wrap" ref={wrap}>
      {/* the folder stays shut: pressing it opens the board instead */}
      <GlassFolder
        label="the board"
        meta="photos and their songs"
        art="none"
        seed={7}
        files={TUCKED}
        action="none"
        width={200}
        open={false}
        onOpenChange={(next) => {
          if (next) show();
        }}
      />
      <span className="board-folder-tip" aria-hidden="true">
        open the board
      </span>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: escape closes it from the keyboard */}
      <dialog
        ref={dialog}
        className="board"
        aria-labelledby="board-title"
        aria-describedby="board-about"
        onClose={onClose}
        // escape: the same fade as the cross
        onCancel={(e) => {
          e.preventDefault();
          requestClose();
        }}
        // outside the sheet: the dimmed page round it
        onClick={(e) => {
          const t = e.target as HTMLElement;
          if (t === e.currentTarget || t.classList.contains("board-wrap"))
            requestClose();
        }}
      >
        {open ? (
          <div className="board-wrap">
            <div className="board-sheet">
              <button
                type="button"
                className="board-shut"
                ref={shut}
                aria-label="Close the board"
                onClick={requestClose}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
              <div className="board-surface">
                <header className="board-head">
                  <h2 id="board-title">The board</h2>
                  <p id="board-about">
                    bits of life, on a string
                    <span className="sr-only">
                      . drag a photo onto the record in the middle to hear its
                      song (or press it; press it again to take it off; arrow
                      keys move one).
                    </span>
                  </p>
                  <button
                    type="button"
                    className="board-reset"
                    aria-label="Reset the photos to where they started"
                    onClick={resetBoard}
                  >
                    reset
                  </button>
                </header>
                <Board
                  layout={layout}
                  places={places}
                  reset={reset}
                  from={from}
                  closing={closing}
                  onArrange={setLayout}
                  onMove={move}
                />
              </div>
            </div>
          </div>
        ) : null}
      </dialog>
    </div>
  );
}
