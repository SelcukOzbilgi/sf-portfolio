/*
 * the slices on the life page (pages/life.tsx), newest first. to add one,
 * copy an entry to the top of the list and change it:
 *
 *   a note is a line or two about what you're up to, with no title;
 *   a post has a title and as many paragraphs as it needs.
 *
 * each string in `body` is one paragraph of plain text. a bare
 * "saidwho.online" in it is turned into a link to the site
 * (components/linked.tsx).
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
  {
    date: "2026-12-11",
    kind: "note",
    body: [
      "Still waiting on the results for Said Who?, due around 25 January 2027. Meanwhile it's live at saidwho.online: replay ten finished cases, or run your own quote with your own Nebius and Tavily keys.",
    ],
  },
  {
    date: "2026-10-28",
    kind: "note",
    body: [
      "Sent Said Who? in to the Nebius x NVIDIA hackathon today, two days before the deadline, with a two-minute demo.",
    ],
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

// the same, in Turkish, for a blog post read in Turkish
const AYLAR = [
  "Oca",
  "Şub",
  "Mar",
  "Nis",
  "May",
  "Haz",
  "Tem",
  "Ağu",
  "Eyl",
  "Eki",
  "Kas",
  "Ara",
];

/**
 * "2026-12-01" -> "1 Dec 2026" ("1 Ara 2026" in Turkish), the same on the
 * server and in the browser
 */
export const showDate = (date: string, lang: "en" | "tr" = "en") => {
  const [y, m, d] = date.split("-").map(Number);
  return `${d} ${(lang === "tr" ? AYLAR : MONTHS)[m - 1]} ${y}`;
};
