/*
 * the slices on the life page (pages/life.tsx), newest first. to add one,
 * copy an entry to the top of the list and change it:
 *
 *   a note is a line or two about what you're up to, with no title;
 *   a post has a title and as many paragraphs as it needs.
 *
 * each string in `body` is one paragraph of plain text.
 *
 * TODO(efe): both entries below are samples. replace or delete them.
 */

export type Slice = {
  /** yyyy-mm-dd; shown as "1 Dec 2026" */
  date: string;
  kind: "note" | "post";
  /** posts only */
  title?: string;
  body: string[];
  /** a made-up entry, so it's easy to find and delete */
  sample?: boolean;
};

export const SLICES: readonly Slice[] = [
  // TODO(efe): sample note, replace or delete
  {
    date: "2026-12-01",
    kind: "note",
    body: [
      "Sample note. A line or two about what I'm up to this week: what I'm reading, where I had çay, what broke and got fixed.",
    ],
    sample: true,
  },
  // TODO(efe): sample post, replace or delete
  {
    date: "2026-11-18",
    kind: "post",
    title: "A sample post title",
    body: [
      "This is a placeholder post, here to show how a longer piece looks on the page. Each paragraph is one string in the list.",
      "A second paragraph, so the spacing between them shows too. Delete this entry once there's a real one above it.",
    ],
    sample: true,
  },
];

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "2026-12-01" -> "1 Dec 2026", the same on the server and in the browser */
export const showDate = (date: string) => {
  const [y, m, d] = date.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
