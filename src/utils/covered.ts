/*
 * a modal over the whole page (the life board): while it's up, the page's
 * own loops (the surfer, the globe) rest, as they do in a hidden tab. they'd
 * only be seen blurred behind it, and every frame of theirs has the browser
 * blur the page under the modal again, which is what stutters while the
 * window is zoomed or resized.
 */

const ATTR = "data-covered";
/** fired on the document when the page is covered or uncovered */
export const COVERED_EVENT = "pagecovered";

/** whether a modal is over the page right now */
export const pageCovered = () =>
  typeof document !== "undefined" &&
  document.documentElement.hasAttribute(ATTR);

/** a modal went up (true) or came down (false) */
export function setPageCovered(on: boolean) {
  document.documentElement.toggleAttribute(ATTR, on);
  document.dispatchEvent(new Event(COVERED_EVENT));
}
