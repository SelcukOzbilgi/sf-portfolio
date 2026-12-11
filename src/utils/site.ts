/*
 * who the site belongs to, in one place: the page, the <head>, the json-ld
 * and the <noscript> fallback all read from here.
 */

// TODO(efe): domain. not decided yet; this is a temporary address. it is also
// written by hand in public/robots.txt and public/sitemap.xml (static files
// can't import it), so change those two with it.
export const SITE_URL = "https://selcukefeozbilgi.vercel.app";
export const SITE_TITLE = "Selçuk Efe Özbilgi";
export const GIVEN_NAME = "Selçuk Efe";
export const FAMILY_NAME = "Özbilgi";
export const JOB_TITLE = "Founder";
// TODO(efe): set when the domain is bought. while this is null, clicking the
// name copies nothing, it isn't a button, and no address appears anywhere on
// the site. once it's set, clicking "Efe." (or Enter / Space on it) copies it
// and the size chip over the name shuffles into "Email copied".
export const CONTACT_EMAIL: string | null = null;
// the line under the title in a search result; it says what the page says
export const SITE_DESCRIPTION =
  "Istanbul-based founder building AI-native products: AI automation at Shuflow, and something he can't talk about yet.";
// the pages besides the front one, and what a search result or a shared link
// says about each. _app.tsx reads this for the <title>, the description and
// the og / twitter tags; public/sitemap.xml lists the same paths by hand
export const WORK_PATH = "/work";
export const LIFE_PATH = "/life";
// work is a small hub; these three are its pages (see content/work.ts)
export const WORK_PART_PATH = {
  professional: "/work/professional",
  hackathons: "/work/hackathons",
  blog: "/work/blog",
} as const;

export type PageMeta = { title: string; description: string };

export const PAGE_META: Readonly<Record<string, PageMeta>> = {
  [WORK_PATH]: {
    title: `Work — ${SITE_TITLE}`,
    description:
      "Selçuk Efe Özbilgi's work, in three parts: where he has worked and the companies he runs, what he has built at hackathons, and his writing.",
  },
  [WORK_PART_PATH.professional]: {
    title: `Professional work — ${SITE_TITLE}`,
    description:
      "Where Selçuk Efe Özbilgi has worked, and the companies he builds, starting with Shuflow, AI automation.",
  },
  [WORK_PART_PATH.hackathons]: {
    title: `Hackathons — ${SITE_TITLE}`,
    description:
      "What Selçuk Efe Özbilgi has built at hackathons, such as Said Who?, and stories from the events.",
  },
  [WORK_PART_PATH.blog]: {
    title: `Blog — ${SITE_TITLE}`,
    description:
      "Selçuk Efe Özbilgi's writing about work and technology: building AI-native products, from Istanbul.",
  },
  [LIFE_PATH]: {
    title: `Slices of life — ${SITE_TITLE}`,
    description:
      "Slices of life from Selçuk Efe Özbilgi in Istanbul: short posts, notes on what he's up to, and a few things to poke at.",
  },
};

export const TWITTER_HANDLE = "@efeozbilgi1";
// when the page last changed in a way a search engine should care about;
// google wants the time and zone too, a bare date gets flagged
export const LAST_MODIFIED = "2026-12-01T12:00:00+03:00";

export type Profile = { label: string; href: string };

// every public profile, so the dock, the noscript links and the json-ld
// sameAs can't drift apart
export const PROFILES = {
  x: { label: "Twitter", href: "https://x.com/efeozbilgi1" },
  linkedin: {
    label: "LinkedIn",
    href: "https://www.linkedin.com/in/selcukefeozbilgi",
  },
  github: { label: "GitHub", href: "https://github.com/SelcukOzbilgi" },
} as const satisfies Record<string, Profile>;

export type Project = {
  name: string;
  slug: string;
  role: string;
  about: string;
  url: string;
  /** a hackathon entry rather than a company */
  hackathon?: boolean;
};

export const PROJECTS: readonly Project[] = [
  {
    name: "Shuflow",
    slug: "shuflow",
    role: "Founder",
    about: "AI automation and digital solutions studio",
    url: "https://shuflow.com",
  },
  // TODO(efe): the next company stays off the site (and out of the json-ld)
  // until it ships; its entry and how to bring it back are in
  // unannounced/project.ts
  {
    name: "Said Who?",
    slug: "said-who",
    role: "Builder",
    about: "Finds the original source of a quote",
    url: "https://saidwho.online",
    hackathon: true,
  },
  // TODO(efe): the other hackathon build stays off the site (and out of the
  // json-ld) for now; its entry and how to bring it back are in
  // unannounced/project.ts
];

const project = (slug: string) => {
  const found = PROJECTS.find((p) => p.slug === slug);
  if (!found) throw new Error(`unknown project: ${slug}`);
  return found;
};

export const SHUFLOW = project("shuflow");
export const SAID_WHO = project("said-who");
