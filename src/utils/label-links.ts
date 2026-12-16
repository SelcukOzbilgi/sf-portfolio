/*
 * write on each cobalt line and box how big it is, like the guides do.
 *
 * the numbers have to follow what's on screen, not what was there when the
 * page first ran: a link can start hidden (the other language of a post,
 * see components/post-page.tsx) and only show later, the font can swap in,
 * the window can change and a title can wrap. so watchLabels keeps them
 * written: it measures again whenever any of those happens, without polling.
 */

/** the line a link's number sits on: its last one (the number goes there,
    see .lnk-t::after in globals.css), or nothing if it isn't drawn at all */
const lastLine = (el: Element) => {
  const lines = el.getClientRects();
  const line = lines[lines.length - 1];
  return line && line.width > 0 ? line : null;
};

export const labelLinks = (column: HTMLElement) => {
  for (const el of column.querySelectorAll<HTMLElement>(".lnk-t")) {
    // a link wrapped over lines is drawn line by line, each its own measure;
    // the number is the width of the line it's written on. a hidden link
    // gets no number at all rather than a 0, and is written as it shows
    const line = lastLine(el);
    if (line) el.dataset.w = String(Math.round(line.width));
    else delete el.dataset.w;
  }
  // and on the box round the name, its width and height
  const name = column.querySelector<HTMLElement>(".name");
  const box = column.querySelector<HTMLElement>(".name-box");
  if (name && box) {
    const r = name.getBoundingClientRect();
    if (r.width === 0) return;
    const size = `${Math.round(r.width)} × ${Math.round(r.height)}`;
    // kept aside too: the chip can be showing something else for a while
    // (see copyEmail in pages/index.tsx) and needs to know what to go back to
    box.dataset.measure = size;
    if (!box.hasAttribute("data-says")) box.dataset.size = size;
  }
};

/** the nearest box round an inline: a ResizeObserver never hears from an
    inline itself (its size always reads as empty), only from a block */
const blockOf = (el: Element) => {
  let n = el.parentElement;
  while (n && getComputedStyle(n).display === "inline") n = n.parentElement;
  return n;
};

/**
 * keep the numbers right for as long as the column is up: when a link shows
 * (a block round it goes from nothing to something), when the window or a
 * line's wrap changes, when the font loads, and when new links come in.
 * measuring happens inside the observer's callback, which runs after layout
 * and before paint, so a link that just appeared is drawn with its number.
 * returns the way to stop.
 */
export const watchLabels = (column: HTMLElement) => {
  const write = () => labelLinks(column);
  const sizes = new ResizeObserver(write);
  const track = () => {
    sizes.observe(column);
    for (const el of column.querySelectorAll(".lnk-t, .name")) {
      const block = blockOf(el);
      // observing the same block again does nothing
      if (block && column.contains(block)) sizes.observe(block);
    }
  };
  track();
  write();
  // links added later (a post swapped for another, a list that grows). only
  // a change that brings or takes a link counts: other things in the column
  // (the board on /life) change their nodes all the time
  const isLink = (n: Node) =>
    n instanceof Element &&
    (n.matches(".lnk-t, .name") || !!n.querySelector(".lnk-t, .name"));
  const added = new MutationObserver((changes) => {
    if (
      !changes.some(
        (c) =>
          [...c.addedNodes].some(isLink) || [...c.removedNodes].some(isLink),
      )
    )
      return;
    track();
    write();
  });
  added.observe(column, { childList: true, subtree: true });
  // a font swap can change a word's width without changing any box's size
  let live = true;
  document.fonts.ready.then(() => live && write());
  document.fonts.addEventListener("loadingdone", write);
  return () => {
    live = false;
    sizes.disconnect();
    added.disconnect();
    document.fonts.removeEventListener("loadingdone", write);
  };
};
