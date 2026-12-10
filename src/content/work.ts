import type { SocialKind } from "@/components/sketch";
import { type Project, SAID_WHO, SHUFLOW, WORK_PART_PATH } from "@/utils/site";

/*
 * everything on the work pages, in one place. /work is a small hub that
 * points at the three parts, each its own page (pages/work/):
 *   professional  /work/professional  where i've worked, as a plain list
 *   hackathons    /work/hackathons    what was built at hackathons, and
 *                                      stories from the events
 *   blog          /work/blog          writing about work and tech
 * edit this file, not the pages.
 *
 * TODO(efe): the jobs, the hackathon story and the blog posts are all
 * sample entries. fill them in or delete them; each one is marked.
 */

export type PartKey = keyof typeof WORK_PART_PATH;

export type Part = {
  key: PartKey;
  path: string;
  label: string;
  /** its drawing, on the hub and in the front page's fan over "work" */
  sign: SocialKind;
  /** one line on what's there, for the hub */
  line: string;
  /** the page's heading, up to the boxed word, and the boxed word */
  lead: string;
  name: string;
};

// the three parts, in the order they're listed everywhere
export const PARTS: readonly Part[] = [
  {
    key: "professional",
    path: WORK_PART_PATH.professional,
    label: "Professional",
    sign: "tie",
    line: "Where I've worked",
    lead: "My day",
    name: "job.",
  },
  {
    key: "hackathons",
    path: WORK_PART_PATH.hackathons,
    label: "Hackathons",
    sign: "laptop",
    line: "What I built over a weekend, and what happened there",
    lead: "Built at",
    name: "hackathons.",
  },
  {
    key: "blog",
    path: WORK_PART_PATH.blog,
    label: "Blog",
    sign: "notebook",
    line: "Writing about work and tech",
    lead: "Here's my",
    name: "blog.",
  },
];

export type Job = {
  /** lowercased on the page, e.g. "Software engineer" */
  role: string;
  org: string;
  /** when it started, yyyy or yyyy-mm; none if not filled in yet */
  start?: string;
  /** when it ended, yyyy or yyyy-mm; none while it's still going on */
  end?: string;
  /** the company's site, if it has one worth linking */
  url?: string;
  /** public/images/logos/<logo>.png */
  logo?: string;
  /**
   * public/images/previews/<preview>.webp, shown on hovering or focusing the
   * company's name, as on the front page
   */
  preview?: string;
  /** a made-up entry, in pencil grey until it's real */
  sample?: boolean;
};

// professional: where i've worked, newest first, as it's listed
export const JOBS: readonly Job[] = [
  // TODO(efe): the month (or year) Shuflow started, as `start: "yyyy-mm"`;
  // until then its date reads "now"
  {
    role: SHUFLOW.role,
    org: SHUFLOW.name,
    url: SHUFLOW.url,
    logo: SHUFLOW.slug,
    preview: SHUFLOW.slug,
  },
  // TODO(efe): sample entry, replace with a real one
  {
    role: "Role title",
    org: "Company Name",
    start: "2024",
    sample: true,
  },
  // TODO(efe): sample entry, replace with a real one
  {
    role: "Role title",
    org: "Company Name",
    start: "2023",
    end: "2024",
    sample: true,
  },
  // TODO(efe): sample entry, replace with a real one
  {
    role: "Role title",
    org: "Company Name",
    start: "2021",
    end: "2023",
    sample: true,
  },
];

export type Work = {
  name: string;
  /** what it is, in a few words: "AI automation and digital solutions studio" */
  about: string;
  /** what you were on it: "Founder", "Builder" */
  role: string;
  /** "Company", "Hackathon", "Side project"... */
  kind: string;
  url?: string;
  /** public/images/logos/<logo>.png */
  logo?: string;
  /** public/images/previews/<preview>.webp, shown on hover */
  preview?: string;
};

// the real ones come from site.ts, so their names, links and one-liners
// can't drift from the front page and the json-ld. only hackathon builds are
// listed as projects now (where i've worked is JOBS)
const real = (p: Project): Work => ({
  name: p.name,
  about: p.about,
  role: p.role,
  kind: "Hackathon",
  url: p.url,
  logo: p.slug,
  preview: p.slug,
});

/**
 * a row with only a line on it, for what's on the way: no logo, link,
 * preview, label or description, and its last word trails off in three
 * hopping dots. it's not a project, so it stays out of the json-ld
 */
export type Teaser = { teaser: string };

/** a row in a list of work: a project, or a teaser */
export type WorkRow = Work | Teaser;

// hackathons: what was built there
export const HACKATHONS: readonly WorkRow[] = [
  real(SAID_WHO),
  // TODO(efe): the other hackathon build is off the site for now; see
  // unannounced/project.ts
  { teaser: "Cooking up the next one" },
];

export type Story = {
  /** the event, e.g. "Some Hackathon 2025" */
  event: string;
  /** yyyy-mm-dd, the day it ended */
  date: string;
  title: string;
  /** a paragraph a string */
  body: readonly string[];
  /** a made-up entry, shown in grey until it's real */
  sample?: boolean;
};

// hackathons: stories from the events, newest first
export const STORIES: readonly Story[] = [
  // TODO(efe): sample story, replace with a real one (or delete)
  {
    event: "Hackathon Name 2025",
    date: "2025-10-26",
    title: "What happened in those 48 hours",
    body: [
      "A few lines on the event: who you built with, what you set out to make, what broke at three in the morning, and what you'd do differently.",
    ],
    sample: true,
  },
];

export type Post = {
  /** yyyy-mm-dd */
  date: string;
  title: string;
  /** a line on what it's about */
  summary: string;
  /** where it's published, if it lives elsewhere */
  url?: string;
  sample?: boolean;
};

// blog: writing about work and tech, newest first
export const POSTS: readonly Post[] = [
  // TODO(efe): sample post, replace with a real one
  {
    date: "2026-11-20",
    title: "A sample post title",
    summary: "One line on what the post is about.",
    sample: true,
  },
  // TODO(efe): sample post, replace with a real one
  {
    date: "2026-10-02",
    title: "Another sample post",
    summary: "One line on what this one is about.",
    sample: true,
  },
];
