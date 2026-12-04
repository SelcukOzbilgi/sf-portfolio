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
// TODO(efe): no public email yet. while this is empty, clicking the name does
// nothing and no address appears anywhere on the site.
export const AUTHOR_EMAIL = "";
// the line under the title in a search result; it says what the page says
export const SITE_DESCRIPTION =
  "Istanbul-based founder building AI-native products: AI automation at Shuflow, and something he can't talk about yet.";
export const TWITTER_HANDLE = "@efeozbilgi1";
// when the page last changed in a way a search engine should care about;
// google wants the time and zone too, a bare date gets flagged
export const LAST_MODIFIED = "2026-12-01T12:00:00+03:00";

export type Profile = { label: string; href: string };

// every public profile, so the dock, the noscript links and the json-ld
// sameAs can't drift apart
export const PROFILES = {
  x: { label: "X", href: "https://x.com/efeozbilgi1" },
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
  {
    name: "Said Who?",
    slug: "said-who",
    role: "Builder",
    about: "Finds the original source of a quote",
    url: "https://saidwho.online",
    hackathon: true,
  },
];

const project = (slug: string) => {
  const found = PROJECTS.find((p) => p.slug === slug);
  if (!found) throw new Error(`unknown project: ${slug}`);
  return found;
};

export const SHUFLOW = project("shuflow");
export const SAID_WHO = project("said-who");
