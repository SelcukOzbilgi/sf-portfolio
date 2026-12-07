import { useEffect, useRef, useState } from "react";
import { Board, type Layout } from "@/components/board/board";
import GlassFolder, {
  type FolderFile,
} from "@/components/ui/glass-folder-cards";
import { BOARD } from "@/content/board";

/*
 * a glass folder beside the slices on the life page, with a few photos
 * peeking out. pressed, it opens the board (board/board.tsx) over the
 * whole window as a modal dialog: the browser keeps focus inside it and
 * escape closes it; pressing outside the board, or the cross, does too.
 * the page underneath doesn't scroll meanwhile, and focus goes back to the
 * folder afterwards.
 *
 * the board itself is only put together once it's opened, so the page loads
 * nothing for it but the folder. where each photo was left is kept for as
 * long as the page is; until one is moved, they're laid out afresh for the
 * window each time. closing it (the cross, escape, or outside) fades it
 * away first, unless motion is reduced.
 */

const CLOSE_MS = 260;

// the three photos tucked in it: pale washes in the first board photos'
// colours, until the board has real photos (TODO(efe): or pass `image`)
const TUCKED: FolderFile[] = BOARD.slice(0, 3).map((pin) => ({
  name: pin.caption,
  image: pin.image,
  art: pin.image
    ? undefined
    : {
        style: "marble",
        colors: [pin.tint[0], "#ffffff", pin.tint[1], pin.tint[0]],
        scale: 0.8,
        warp: 2.4,
        angle: 0.6,
        gloss: 0.3,
        veins: 0,
      },
}));

export function BoardFolder() {
  const [open, setOpen] = useState(false);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [moved, setMoved] = useState(false);
  const [from, setFrom] = useState<{ x: number; y: number } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const shut = useRef<HTMLButtonElement>(null);

  const show = () => {
    // the photos come out of the folder
    const r = wrap.current?.querySelector(".gf-root")?.getBoundingClientRect();
    setFrom(r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null);
    // laid out afresh for this window, unless one has been moved
    if (!moved) setLayout(null);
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
    // nothing on it answers while it fades (it unmounts when it's shut)
    d.querySelector(".board-wrap")?.setAttribute("inert", "");
    shutting.current = window.setTimeout(() => {
      shutting.current = 0;
      d.close();
    }, CLOSE_MS);
  };

  // showModal once the board is in the dialog; the page stops scrolling
  useEffect(() => {
    const d = dialog.current;
    if (!open || !d) return;
    if (!d.open) d.showModal();
    shut.current?.focus();
    const root = document.documentElement;
    const was = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = was;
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
    setOpen(false);
    hit()?.focus();
  };

  const move = (id: string, fx: number, fy: number) => {
    setMoved(true);
    setLayout((was) => (was ? { ...was, [id]: { ...was[id], fx, fy } } : was));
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
                </header>
                <Board
                  layout={layout}
                  from={from}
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
