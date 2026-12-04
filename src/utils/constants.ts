import { PROFILES, PROJECTS, type Profile } from "./site.ts";

/**
 * the plain lists behind the json-ld (see structured-data.ts) and the
 * <noscript> fallback in _app.tsx. the facts themselves live in site.ts.
 */

export type { Project } from "./site.ts";
export { PROJECTS };

export type Social = Profile;

export const SOCIALS: readonly Social[] = [
  PROFILES.x,
  PROFILES.linkedin,
  PROFILES.github,
];
