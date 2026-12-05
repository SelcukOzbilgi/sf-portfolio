import { useSyncExternalStore } from "react";

/*
 * which season the scene is drawn in. winter from december to february,
 * autumn the rest of the year, decided in the browser: the server can't
 * know the visitor's date, so it renders a fixed season and the browser
 * corrects it straight after hydration (useSyncExternalStore does that
 * without a hydration mismatch). `?season=winter|autumn` overrides it.
 */

export type Season = "autumn" | "winter";

export const seasonOf = (date: Date): Season =>
  [11, 0, 1].includes(date.getMonth()) ? "winter" : "autumn";

const subscribe = (change: () => void) => {
  window.addEventListener("popstate", change);
  return () => window.removeEventListener("popstate", change);
};

/** the address's query string, or null while rendering on the server */
export function useQuery(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => null,
  );
}

const asSeason = (v: string | null): Season | null =>
  v === "winter" || v === "autumn" ? v : null;

/** the season to draw; the server, and the first render in the browser, use autumn */
export function useSeason(): Season {
  const query = useQuery();
  if (query === null) return "autumn";
  const asked = asSeason(new URLSearchParams(query).get("season"));
  return asked ?? seasonOf(new Date());
}
