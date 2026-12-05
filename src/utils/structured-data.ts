import { PROJECTS, SOCIALS } from "@/utils/constants";
import {
  FAMILY_NAME,
  GIVEN_NAME,
  JOB_TITLE,
  LAST_MODIFIED,
  SITE_DESCRIPTION,
  SITE_TITLE,
  SITE_URL,
} from "@/utils/site";

/**
 * schema.org JSON-LD for search engines only: nothing here renders on the
 * page. it describes the site's owner as one connected entity (a @graph of
 * nodes that point at each other by @id) so search engines can tie the
 * website, the profiles and the projects to a single person.
 *
 * everything is derived from site.ts, so the visible page and this data
 * can't drift apart. only add facts that are publicly sourced.
 */

const PERSON_ID = `${SITE_URL}/#person`;
const WEBSITE_ID = `${SITE_URL}/#website`;
const PROFILE_ID = `${SITE_URL}/#profile`;
const PERSON_REF = { "@id": PERSON_ID };

const KNOWS_ABOUT = [
  "Artificial intelligence",
  "AI automation",
  "AI agents",
  "Product development",
  "Web development",
];

const website = {
  "@type": "WebSite",
  "@id": WEBSITE_ID,
  url: SITE_URL,
  name: SITE_TITLE,
  description: SITE_DESCRIPTION,
  inLanguage: "en",
  publisher: PERSON_REF,
};

// ProfilePage is what Google documents for a page whose main subject is one
// person
const profilePage = {
  "@type": "ProfilePage",
  "@id": PROFILE_ID,
  url: SITE_URL,
  name: SITE_TITLE,
  isPartOf: { "@id": WEBSITE_ID },
  dateModified: LAST_MODIFIED,
  mainEntity: PERSON_REF,
};

const person = {
  "@type": "Person",
  "@id": PERSON_ID,
  name: SITE_TITLE,
  givenName: GIVEN_NAME,
  familyName: FAMILY_NAME,
  url: SITE_URL,
  jobTitle: JOB_TITLE,
  description: SITE_DESCRIPTION,
  homeLocation: {
    "@type": "Place",
    name: "Istanbul, Türkiye",
    address: {
      "@type": "PostalAddress",
      addressLocality: "Istanbul",
      addressCountry: "TR",
    },
  },
  knowsAbout: KNOWS_ABOUT,
  sameAs: SOCIALS.map((social) => social.href),
};

// the companies are organisations he founded; the hackathon entries are
// pieces of software he made
const projects = PROJECTS.map((project) =>
  project.hackathon
    ? {
        "@type": "SoftwareApplication",
        name: project.name,
        url: project.url,
        description: project.about,
        applicationCategory: "WebApplication",
        author: PERSON_REF,
      }
    : {
        "@type": "Organization",
        name: project.name,
        url: project.url,
        description: project.about,
        founder: PERSON_REF,
      },
);

const GRAPH = {
  "@context": "https://schema.org",
  "@graph": [website, profilePage, person, ...projects],
};

// "<" is escaped so no string in the data can close the script tag early
export const JSON_LD = JSON.stringify(GRAPH).replace(/</g, "\\u003c");
