#!/usr/bin/env node
/*
 * the board's songs are Apple's own 30-second previews, played straight
 * from Apple. their addresses can change, so this fills them in again from
 * each song's Apple track id in src/content/board.ts (the preview, the
 * Apple Music link and the cover), using Apple's public iTunes lookup (no
 * key). nothing is downloaded: only the addresses are written.
 *
 *   node scripts/apple-previews.mjs          refresh board.ts in place
 *   node scripts/apple-previews.mjs --check  only say what would change
 *   node scripts/apple-previews.mjs --search "song artist"
 *                                            list candidates and their ids
 *
 * it isn't part of the site: it runs on a computer, by hand.
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const BOARD = fileURLToPath(
  new URL("../src/content/board.ts", import.meta.url),
);
// the US store first: lookups in some stores (Turkey's, for one) leave
// the previews out
const STORES = ["us", "tr"];
const API = "https://itunes.apple.com";

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function get(path, params) {
  const url = `${API}/${path}?${new URLSearchParams(params)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  return res.json();
}

/** each id's track, from the first store that has a preview for it */
async function lookup(ids) {
  const found = new Map();
  for (const country of STORES) {
    const left = ids.filter((id) => !found.has(id));
    if (!left.length) break;
    const data = await get("lookup", { id: left.join(","), country });
    for (const t of data.results) {
      if (t.wrapperType === "track" && t.previewUrl) found.set(t.trackId, t);
    }
    await wait(800); // Apple asks for a gentle pace
  }
  return found;
}

async function search(term) {
  for (const country of STORES) {
    const data = await get("search", {
      term,
      media: "music",
      entity: "song",
      limit: "10",
      country,
    });
    console.log(`\n[${country}]`);
    for (const t of data.results)
      console.log(
        `${t.trackId}  ${t.trackName} — ${t.artistName}  (${t.collectionName}, ${t.releaseDate?.slice(0, 4)})${t.previewUrl ? "" : "  no preview"}`,
      );
    await wait(800);
  }
}

async function refresh(check) {
  const src = await readFile(BOARD, "utf8");
  // apple("sea", "title", "artist", <track id>, { previewUrl, appleUrl, artwork })
  const entry =
    /(\d{5,}),(\s*\{\s*)previewUrl:(\s*)"[^"]*",(\s*)appleUrl:(\s*)"[^"]*",(\s*)artwork:(\s*)"[^"]*",/g;
  const ids = [...src.matchAll(entry)].map((m) => Number(m[1]));
  if (!ids.length) throw new Error("no apple(...) songs in board.ts");
  const tracks = await lookup(ids);
  let changed = 0;
  // (the gaps are kept as they are, however the formatter wrapped them)
  const out = src.replace(entry, (all, id, open, p, b, q, c, r) => {
    const t = tracks.get(Number(id));
    if (!t) {
      console.warn(
        `! ${id}: no preview in ${STORES.join("/")}; left as it was`,
      );
      return all;
    }
    const art = t.artworkUrl100.replace(/\/\d+x\d+bb\./, "/300x300bb.");
    const next = `${id},${open}previewUrl:${p}"${t.previewUrl}",${b}appleUrl:${q}"${t.trackViewUrl}",${c}artwork:${r}"${art}",`;
    if (next !== all) changed += 1;
    console.log(
      `${next === all ? " " : "~"} ${id}  ${t.trackName} — ${t.artistName}`,
    );
    return next;
  });
  if (check) console.log(`\n${changed} would change`);
  else if (changed) {
    await writeFile(BOARD, out);
    console.log(`\n${changed} updated in src/content/board.ts`);
  } else console.log("\nall up to date");
}

const args = process.argv.slice(2);
if (args[0] === "--search" && args[1]) await search(args[1]);
else await refresh(args.includes("--check"));
