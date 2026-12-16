import NextLink from "next/link";
import { useEffect, useLayoutEffect, useRef } from "react";
import { Bosphorus } from "@/components/istanbul/icon";
import { LOOK, TextureFilters } from "@/components/options";
import { paced, reveal, watchItems } from "@/components/reveal";
import { underline } from "@/components/sketch";
import { labelLinks, watchLabels } from "@/utils/label-links";

/*
 * the frame every page but the front one sits in: the front page's heading,
 * with the last word in the cobalt box a design tool draws round a selected
 * layer, the bridge and a way home under it, then the page's own content.
 *
 * unlike the front page it scrolls (see .v2.page in page.css): these pages
 * hold lists that grow, so the type stays its size instead of shrinking to
 * fit the window. there's no opening either; the box is simply dragged out.
 */

export function Page({
  lead,
  name,
  peeking,
  up,
  beside,
  className,
  children,
}: {
  /** the heading up to the boxed word, e.g. "Here's my" */
  lead: string;
  /** the boxed word, e.g. "work." */
  name: string;
  /** a link's screenshot is up: the rest of the page steps back */
  peeking?: boolean;
  /** a page one level down: the way back offers its parent before home */
  up?: { href: string; label: string };
  /** a small drawing just after the heading, on its baseline (decorative) */
  beside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const columnRef = useRef<HTMLDivElement>(null);

  // the numbers on the cobalt lines and the size on the box, as on the front
  // page, kept right as links show, the window or the font changes (see
  // watchLabels), and written again whenever anything redraws
  useEffect(
    () => (columnRef.current ? watchLabels(columnRef.current) : undefined),
    [],
  );
  useLayoutEffect(() => {
    if (columnRef.current) labelLinks(columnRef.current);
  });

  // the heading comes in word by word, and the page's items after it one
  // at a time (components/reveal.tsx)
  const head = reveal();
  const leadWords = head.words(lead);
  const nameWords = head.words(name);
  // what comes after the heading starts once it's mostly written
  const headEnd = head.next();

  return (
    <div
      className={className ? `v2 page ${className}` : "v2 page"}
      data-stage="settled"
      data-marks="guide"
      data-peek={peeking ? "" : undefined}
      style={LOOK}
    >
      <div
        className={`v2-column ${paced}`}
        style={{ "--rv-head-end": headEnd } as React.CSSProperties}
        ref={(el) => {
          columnRef.current = el;
          return watchItems(el);
        }}
      >
        <header className="head fade">
          <h1 {...head.block()}>
            <span className="tx">{leadWords} </span>
            {/* the same box as the front page's name, but nothing to press */}
            <span className="name" data-inert="">
              <span className="tx">{nameWords}</span>
              <span className="name-box" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </span>
            </span>
            {/* takes no room, so the heading never wraps for it */}
            {beside ? (
              <span className="h1-beside" aria-hidden="true">
                {beside}
              </span>
            ) : null}
          </h1>
          <p className="where">
            <Bosphorus seed={43} />
            <span className="tx">Back to </span>
            {up ? (
              <>
                <NextLink className="lnk" href={up.href}>
                  <span
                    className="lnk-t"
                    style={{ "--pen": underline(29) } as React.CSSProperties}
                  >
                    <span className="tx">{up.label}</span>
                  </span>
                </NextLink>
                <span className="tx">, or </span>
              </>
            ) : null}
            <NextLink className="lnk" href="/">
              <span
                className="lnk-t"
                style={{ "--pen": underline(19) } as React.CSSProperties}
              >
                <span className="tx">the front page</span>
              </span>
            </NextLink>
          </p>
        </header>
        {children}
      </div>
      <TextureFilters />
    </div>
  );
}
