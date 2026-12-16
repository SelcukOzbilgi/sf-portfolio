import Head from "next/head";
import NextLink from "next/link";
import { useRouter } from "next/router";
import { useLayoutEffect, useState } from "react";
import { Linked } from "@/components/linked";
import { paced, reveal, revealItem, watchItems } from "@/components/reveal";
import { underline } from "@/components/sketch";
import { showDate } from "@/content/life";
import type { Post, PostText } from "@/content/work";
import { SITE_TITLE, WORK_PART_PATH } from "@/utils/site";

/*
 * a blog post on its own page (pages/work/blog/[slug].tsx): when, the
 * title, the whole post, and the way back to the list. a post with a
 * Turkish version (`tr` in content/work.ts) can be read in either: an
 * EN / TR switch by the date swaps the title, the date and the body.
 *
 * both versions are in the html; which one shows is up to data-post-lang
 * on <html> (page.css). a tiny script ahead of the post sets it before
 * anything is painted, from ?lang=tr or ?lang=en in the address, else the
 * reader's last choice (localStorage), else english, so there's no flash
 * of the other language. the server always sends english, for search.
 */

type Lang = "en" | "tr";

const KEY = "post-lang";
const ATTR = "data-post-lang";

/** the language to show: the address's ?lang, else the last choice */
const chosen = (): Lang => {
  try {
    const asked = new URLSearchParams(window.location.search).get("lang");
    const lang =
      asked === "tr" || asked === "en" ? asked : localStorage.getItem(KEY);
    return lang === "tr" ? "tr" : "en";
  } catch {
    return "en";
  }
};

// the same, as a script that runs while the page is still being read in
const BEFORE_PAINT = `(function(){try{var q=new URLSearchParams(location.search).get("lang");var l=q==="tr"||q==="en"?q:localStorage.getItem("${KEY}");document.documentElement.setAttribute("${ATTR}",l==="tr"?"tr":"en")}catch(e){}})()`;

const NAMES: Record<Lang, string> = { en: "English", tr: "Türkçe" };
const BACK: Record<Lang, string> = { en: "← blog", tr: "← bloga dön" };

/** the two-way switch: a pair of toggle buttons, the chosen one pressed */
function LangSwitch({
  lang,
  choose,
}: {
  lang: Lang;
  choose: (lang: Lang) => void;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a pair of toggle buttons, not a form's fieldset
    <div className="lang-switch" role="group" aria-label="Language / Dil">
      {(["en", "tr"] as const).map((l, i) => (
        <span key={l}>
          {i > 0 ? <span aria-hidden="true">/</span> : null}
          <button
            type="button"
            lang={l}
            data-lang={l}
            aria-pressed={lang === l}
            onClick={() => choose(l)}
          >
            {l.toUpperCase()}
            <span className="sr-only"> ({NAMES[l]})</span>
          </button>
        </span>
      ))}
    </div>
  );
}

export function PostArticle({ post }: { post: Post }) {
  const router = useRouter();
  const tr = post.tr;
  const [lang, setLang] = useState<Lang>("en");

  // after a client-side visit the script above didn't run: pick here, before
  // the paint. and when the page goes, so does the choice on <html>. a post
  // with no turkish is always read in english, whatever came before it
  useLayoutEffect(() => {
    if (!tr) {
      setLang("en");
      return;
    }
    const l = chosen();
    document.documentElement.setAttribute(ATTR, l);
    setLang(l);
    return () => document.documentElement.removeAttribute(ATTR);
  }, [tr]);

  const choose = (l: Lang) => {
    setLang(l);
    document.documentElement.setAttribute(ATTR, l);
    try {
      localStorage.setItem(KEY, l);
    } catch {}
    // a shared ?lang= keeps saying what's on screen
    if (router.query.lang) {
      router.replace(
        { pathname: router.pathname, query: { ...router.query, lang: l } },
        undefined,
        { shallow: true, scroll: false },
      );
    }
  };

  const en: PostText = {
    title: post.title,
    summary: post.summary,
    body: post.body ?? [],
  };
  const versions: [Lang, PostText][] = tr
    ? [
        ["en", en],
        ["tr", tr],
      ]
    : [["en", en]];

  return (
    // its own watcher too: a post swapped for another (keyed by slug) brings
    // new paragraphs, and those below the fold wait to be scrolled to
    <article className="post post-page part fade" lang={lang} ref={watchItems}>
      {tr ? (
        <>
          <script
            // biome-ignore lint/security/noDangerouslySetInnerHtml: our own fixed script, no data in it
            dangerouslySetInnerHTML={{ __html: BEFORE_PAINT }}
          />
          {/* the tab's title and the description follow the language read;
              the english ones come from _app.tsx */}
          {lang === "tr" ? (
            <Head>
              <title>{`${tr.title} — ${SITE_TITLE}`}</title>
              <meta
                name="description"
                content={tr.summary ?? tr.body[0] ?? tr.title}
              />
            </Head>
          ) : null}
        </>
      ) : null}
      <div className="post-top">
        <p className="when">
          {versions.map(([l]) => (
            <time key={l} data-lang={l} lang={l} dateTime={post.date}>
              {showDate(post.date, l)}
            </time>
          ))}
        </p>
        {tr ? <LangSwitch lang={lang} choose={choose} /> : null}
      </div>
      {versions.map(([l, text]) => {
        // the title and the first paragraph are written word by word after
        // the page's heading, the rest come in a paragraph at a time
        const title = reveal("var(--rv-head-end, 0ms)");
        const titleWords = title.words(text.title);
        const first = reveal(title.next());
        const [lead, ...rest] = text.body;
        // called, not drawn, so its words are counted before first.block()
        const leadWords = lead
          ? Linked({ text: lead, seed: 131, rv: first })
          : null;
        return (
          <div
            key={l}
            className={`post-lang ${paced}`}
            data-lang={l}
            lang={l}
            style={{ "--rv-items-at": first.next() } as React.CSSProperties}
          >
            <h2 {...title.block("tx post-page-title")}>{titleWords}</h2>
            {lead ? <p {...first.block("tx post-body")}>{leadWords}</p> : null}
            {rest.map((para, k) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: fixed copy
              <p key={k} {...revealItem(k, "tx post-body", true)}>
                <Linked text={para} seed={131 + (k + 1) * 7} />
              </p>
            ))}
            <p className="post-back">
              <NextLink className="lnk" href={WORK_PART_PATH.blog}>
                <span
                  className="lnk-t"
                  style={{ "--pen": underline(149) } as React.CSSProperties}
                >
                  <span className="tx">{BACK[l]}</span>
                </span>
              </NextLink>
            </p>
          </div>
        );
      })}
    </article>
  );
}
