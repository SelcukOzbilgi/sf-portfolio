import type { SocialKind } from "@/components/sketch";
import { type Project, SAID_WHO, SHUFLOW, WORK_PART_PATH } from "@/utils/site";

/*
 * everything on the work pages, in one place. /work is a small hub that
 * points at the three parts, each its own page (pages/work/):
 *   professional  /work/professional  the timeline of where i've worked,
 *                                      and the companies
 *   hackathons    /work/hackathons    what was built at hackathons, and
 *                                      stories from the events
 *   blog          /work/blog          writing about work and tech
 * edit this file, not the pages.
 *
 * TODO(efe): the timeline, the hackathon story and the blog posts are all
 * sample entries, and the last two companies are empty slots. fill them in
 * or delete them; each one is marked.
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
    line: "Where I've worked, and the companies I'm building",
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
  /** as it should read, e.g. "2023–2025" or "2024–present" */
  years: string;
  /** when it started, yyyy or yyyy-mm: what the timeline sorts by */
  start: string;
  role: string;
  org: string;
  /** one sentence about what you did there */
  note: string;
  /** the company's site, if it has one worth linking */
  url?: string;
  /** a made-up entry: drawn as an empty frame until it's real */
  sample?: boolean;
};

// any order: the timeline sorts them by start
export const JOBS: readonly Job[] = [
  // TODO(efe): sample entry, replace with a real one
  {
    years: "2024–present",
    start: "2024",
    role: "Role title",
    org: "Company Name",
    note: "One sentence about what you did there and what came of it.",
    sample: true,
  },
  // TODO(efe): sample entry, replace with a real one
  {
    years: "2023–2024",
    start: "2023",
    role: "Role title",
    org: "Company Name",
    note: "One sentence about what you did there and what came of it.",
    sample: true,
  },
  // TODO(efe): sample entry, replace with a real one
  {
    years: "2021–2023",
    start: "2021",
    role: "Role title",
    org: "Company Name",
    note: "One sentence about what you did there and what came of it.",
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
  /** an empty slot, waiting for a project */
  sample?: boolean;
};

// the real ones come from site.ts, so their names, links and one-liners
// can't drift from the front page and the json-ld
const real = (p: Project): Work => ({
  name: p.name,
  about: p.about,
  role: p.role,
  kind: p.hackathon ? "Hackathon" : "Company",
  url: p.url,
  logo: p.slug,
  preview: p.slug,
});

// professional: the companies
export const COMPANIES: readonly Work[] = [
  real(SHUFLOW),
  // TODO(efe): empty slot for the next project, fill in or delete
  {
    name: "Project Name",
    about: "One line on what it does",
    role: "Role",
    kind: "Side project",
    sample: true,
  },
  // TODO(efe): empty slot for the next project, fill in or delete
  {
    name: "Project Name",
    about: "One line on what it does",
    role: "Role",
    kind: "Side project",
    sample: true,
  },
];

/**
 * a row with only a line on it, for what's on the way: no logo, link,
 * preview, label or description, and its last word trails off in three
 * hopping dots. it's not a project, so it stays out of the json-ld
 */
export type Teaser = { teaser: string };

/** a row in a list of work: a project, or a teaser */
export type WorkRow = Work | Teaser;

/**
 * one stop on the professional page's timeline: a job, or a company of his.
 * `start` is yyyy or yyyy-mm; with none it's where he is now, so it goes last
 */
export type Milestone = {
  when: string;
  start?: string;
  title: string;
  text: string;
  sample?: boolean;
};

// TODO(efe): the month (or year) Shuflow started, as `start: "yyyy-mm"`, and
// `when` to match (e.g. "2025–present"); until then it's simply "Now"
const SHUFLOW_MILESTONE: Milestone = {
  when: "Now",
  title: `${SHUFLOW.role} of ${SHUFLOW.name}`,
  text: `${SHUFLOW.about}.`,
};

const byStart = (a: Milestone, b: Milestone) =>
  a.start === undefined
    ? b.start === undefined
      ? 0
      : 1
    : b.start === undefined
      ? -1
      : a.start.localeCompare(b.start);

/** the jobs and the companies, oldest first, for the professional timeline */
export const MILESTONES: readonly Milestone[] = [
  ...JOBS.map(
    (job): Milestone => ({
      when: job.years,
      start: job.start,
      title: `${job.role} at ${job.org}`,
      text: job.note,
      sample: job.sample,
    }),
  ),
  SHUFLOW_MILESTONE,
].sort(byStart);

/** a picture beside the timeline (public/...), or null for an empty frame */
// TODO(efe): a photo for the timeline, e.g. /images/work/desk.jpg, with alt text
export const TIMELINE_IMAGE: { src: string; alt: string } | null = null;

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
