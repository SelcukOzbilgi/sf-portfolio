import type { Reveal } from "@/components/reveal";
import { underline } from "@/components/sketch";
import { SAID_WHO } from "@/utils/site";

/*
 * the paragraphs of stories, posts and slices are plain text, so they stay
 * easy to edit. a site named in one by its address is drawn as a link to
 * it, opening in a new tab like the site's other outside links. the whole
 * address is the link: "saidwho.online", "www.saidwho.online",
 * "https://saidwho.online/run", but not a full stop or bracket after it.
 * to link another site this way, add it to SITES.
 *
 * the link only ever points at one of SITES, over http(s), and react
 * escapes what it writes, so nothing in a paragraph can become markup.
 */

const SITES: readonly string[] = [SAID_WHO.url];

const literal = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const HOSTS = SITES.map((url) => new URL(url).host);

// an optional scheme and www., one of the hosts, then an optional path of
// url-safe characters; not inside a longer word or address on either side,
// nor the start of a longer domain (saidwho.online.example.com)
const ADDRESS = new RegExp(
  `(?<![\\w.@/-])(https?://)?(www\\.)?(${HOSTS.map(literal).join("|")})(?![\\w-]|\\.[a-z0-9])(/[\\w\\-.~/?#%&=+:@]*)?`,
  "gi",
);
// what a sentence puts after an address, which isn't part of it
const TRAILING = /[.,;:!?'")\]]+$/;

type Bit = { text: string; href?: string; at: number };

/** a paragraph cut into plain text and addresses, each with where it starts */
const cut = (text: string): Bit[] => {
  const bits: Bit[] = [];
  let last = 0;
  for (const m of text.matchAll(ADDRESS)) {
    const at = m.index;
    const [, scheme = "", www = "", host] = m;
    const address = m[0].replace(TRAILING, "");
    // the path, if any, without what the sentence put after it
    const path = address.slice(scheme.length + www.length + host.length);
    if (at > last) bits.push({ text: text.slice(last, at), at: last });
    bits.push({
      text: address,
      href: `${scheme.toLowerCase() || "https://"}${www.toLowerCase()}${host.toLowerCase()}${path}`,
      at,
    });
    last = at + address.length;
  }
  if (last < text.length) bits.push({ text: text.slice(last), at: last });
  return bits;
};

/**
 * a paragraph's text, with each known site's address made a link. with rv,
 * written in word by word, a link arriving whole in its slot (reveal.tsx)
 */
export function Linked({
  text,
  seed,
  rv,
}: {
  text: string;
  seed: number;
  rv?: Reveal;
}) {
  const bits = cut(text);
  if (!bits.some((bit) => bit.href)) return rv ? rv.words(text) : text;
  return bits.map((bit) =>
    bit.href ? (
      <a
        key={bit.at}
        {...(rv ? rv.unit("lnk") : { className: "lnk" })}
        href={bit.href}
        target="_blank"
        rel="noopener noreferrer"
      >
        <span
          className="lnk-t"
          style={{ "--pen": underline(seed + bit.at) } as React.CSSProperties}
        >
          {/* in a span of its own, so the guide's number sits under it
              (.lnk-t > * in globals.css) */}
          <span>{bit.text}</span>
        </span>
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    ) : rv ? (
      <span key={bit.at}>{rv.words(bit.text)}</span>
    ) : (
      bit.text
    ),
  );
}
