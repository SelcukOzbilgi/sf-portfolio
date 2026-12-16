import { FONT_FACE_CSS } from "@/components/options";
import { PROJECTS, SOCIALS } from "@/utils/constants";
import {
  PAGE_META,
  type PageMeta,
  SITE_DESCRIPTION,
  SITE_TITLE,
  SITE_URL,
  TWITTER_HANDLE,
} from "@/utils/site";
import { JSON_LD } from "@/utils/structured-data";
import "@/globals.css";
import "@/components/winter/winter.css";
import "@/components/page.css";
import "@/components/board/board.css";
import type { AppProps } from "next/app";
import Head from "next/head";

export default function App({ Component, pageProps, router }: AppProps) {
  if (router.pathname === "/404") {
    return (
      <>
        <Head>
          {/* biome-ignore lint/security/noDangerouslySetInnerHtml: font faces */}
          <style dangerouslySetInnerHTML={{ __html: FONT_FACE_CSS }} />
        </Head>
        <Component {...pageProps} />
      </>
    );
  }

  // each page is its own address to a search engine
  const path = router.asPath.split(/[?#]/)[0];
  const pageUrl = path === "/" ? SITE_URL : `${SITE_URL}${path}`;
  // the front page speaks for the whole site; the others say what they are.
  // a page made from content (a blog post) brings its own in its props
  const meta: PageMeta | undefined =
    pageProps.meta ?? PAGE_META[router.pathname];
  const title = meta?.title ?? SITE_TITLE;
  const description = meta?.description ?? SITE_DESCRIPTION;

  return (
    <main>
      <Head>
        <title>{title}</title>
        <style
          // biome-ignore lint/security/noDangerouslySetInnerHtml: font faces
          dangerouslySetInnerHTML={{ __html: FONT_FACE_CSS }}
        />
        <meta name="description" content={description} />
        <meta name="author" content={SITE_TITLE} />
        {/* a page that asks not to be listed sets its own, and wins */}
        <meta
          name="robots"
          content="index, follow, max-image-preview:large, max-snippet:-1"
        />
        <link rel="canonical" href={pageUrl} />

        <meta property="og:type" content="website" />
        <meta property="og:url" content={pageUrl} />
        <meta property="og:site_name" content={SITE_TITLE} />
        <meta property="og:locale" content="en_US" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        {/* TODO(efe): no share image yet. add og:image / twitter:image (and
            switch twitter:card back to summary_large_image) once there is one */}

        <meta name="twitter:card" content="summary" />
        <meta name="twitter:site" content={TWITTER_HANDLE} />
        <meta name="twitter:creator" content={TWITTER_HANDLE} />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />

        <script
          type="application/ld+json"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: static json-ld
          dangerouslySetInnerHTML={{ __html: JSON_LD }}
        />
      </Head>

      <Component {...pageProps} />

      {/* the essentials, in plain html, for anything reading the page
          without scripts. the same facts are in the json-ld above */}
      <noscript>
        <h1>{SITE_TITLE}</h1>
        <p>{SITE_DESCRIPTION}</p>
        <nav>
          {SOCIALS.map((social) => (
            <a key={social.label} href={social.href}>
              {social.label}
            </a>
          ))}
        </nav>

        <h2>Projects</h2>
        {PROJECTS.map((project) => (
          <div key={project.slug}>
            <a href={project.url}>
              <strong>{project.name}</strong> — {project.role}
            </a>
            <p>{project.about}</p>
          </div>
        ))}
      </noscript>
    </main>
  );
}
