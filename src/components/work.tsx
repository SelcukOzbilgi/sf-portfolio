import NextLink from "next/link";
import { useEffect, useState } from "react";
import { TrailingDots } from "@/components/dots";
import { Linked } from "@/components/linked";
import { Page } from "@/components/page";
import {
  type Hover,
  PixelPreview,
  peek,
  preload,
} from "@/components/pixel-preview";
import { revealItem } from "@/components/reveal";
import { Pot, SocialSign, underline } from "@/components/sketch";
import { showDate } from "@/content/life";
import {
  type Job,
  PARTS,
  type Part,
  type PartKey,
  type Post,
  postPath,
  postPreview,
  type Story,
  type Teaser,
  type Work,
  type WorkRow,
} from "@/content/work";
import { WORK_PATH } from "@/utils/site";

/*
 * the pieces of the work pages: the hub at /work and its three parts,
 * /work/professional, /work/hackathons and /work/blog (pages/work/). each
 * part is a PartPage: the shared heading, a way back to the hub and the
 * front page, a row to hop between the three, then its own lists, built
 * from the items here. the facts are all in content/work.ts.
 */

type SetHover = React.Dispatch<React.SetStateAction<Hover>>;

const pen = (seed: number) =>
  ({ "--pen": underline(seed) }) as React.CSSProperties;

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");

/** "2024-03" as "mar 2024", "2024" as it is */
const showMonth = (when: string) => {
  const [year, month] = when.split("-");
  return month ? `${MONTHS[Number(month) - 1]} ${year}` : year;
};

/**
 * a row of where i've worked: the role, the company's logo and name on the
 * left, when on the right
 * ("mar 2024 — jun 2025", only the start while it's still going on, "now"
 * with no start filled in). all of it in the mono face, lowercased by the css.
 * a company with a screenshot brings it up on hover, as on the front page
 */
export function JobItem({
  job,
  seed,
  setHover,
  index = 0,
}: {
  job: Job;
  seed: number;
  setHover: SetHover;
  /** its place on the page, for the order things come in (reveal.tsx) */
  index?: number;
}) {
  const org = <span className="tx">{job.org}</span>;
  return (
    <li {...revealItem(index, "job fade")}>
      <p className="job-what">
        <span className="tx">{job.role}</span>
        <span className="sr-only"> at</span>{" "}
        {job.logo ? (
          <>
            {/* biome-ignore lint/performance/noImgElement: tiny logo */}
            <img
              className="job-logo"
              src={`/images/logos/${job.logo}.png`}
              alt=""
              width={20}
              height={20}
            />{" "}
          </>
        ) : null}
        {job.url ? (
          <a
            className="lnk"
            href={job.url}
            target="_blank"
            rel="noopener noreferrer"
            {...(job.preview
              ? peek(setHover, `/images/previews/${job.preview}.webp`)
              : {})}
          >
            <span className="lnk-t" style={pen(seed)}>
              <span>{org}</span>
            </span>
          </a>
        ) : (
          org
        )}
      </p>
      <p className="job-when">
        {job.start ? (
          <time dateTime={job.start}>{showMonth(job.start)}</time>
        ) : (
          "now"
        )}
        {job.start && job.end ? (
          <>
            {" — "}
            <time dateTime={job.end}>{showMonth(job.end)}</time>
          </>
        ) : null}
      </p>
    </li>
  );
}

export function WorkItem({
  work,
  seed,
  setHover,
  index = 0,
}: {
  work: Work;
  seed: number;
  setHover: SetHover;
  /** its place on the page, for the order things come in (reveal.tsx) */
  index?: number;
}) {
  const name = (
    <span
      className="lnk-t"
      style={{ "--pen": underline(seed) } as React.CSSProperties}
    >
      <span className="tx">{work.name}</span>
    </span>
  );
  return (
    <li {...revealItem(index, "work fade")}>
      <span className="work-logo" aria-hidden="true">
        {work.logo ? (
          // biome-ignore lint/performance/noImgElement: tiny logo
          <img
            src={`/images/logos/${work.logo}.png`}
            alt=""
            width={64}
            height={64}
          />
        ) : null}
      </span>
      <p className="work-name">
        {work.url ? (
          <a
            className="lnk"
            href={work.url}
            target="_blank"
            rel="noopener noreferrer"
            {...(work.preview
              ? peek(setHover, `/images/previews/${work.preview}.webp`)
              : {})}
          >
            {name}
          </a>
        ) : (
          <span className="tx">{work.name}</span>
        )}
        <span className="work-kind">
          {work.role}, {work.kind.toLowerCase()}
        </span>
      </p>
      <p className="tx work-about">{work.about}.</p>
    </li>
  );
}

/**
 * a teaser row: its line where a project's name would be, the last word
 * trailing off in dots, and a pot on the boil in the logo's column, so the
 * text still lines up with the names above it
 */
function TeaserItem({ teaser, index = 0 }: Teaser & { index?: number }) {
  const cut = teaser.lastIndexOf(" ") + 1;
  return (
    <li {...revealItem(index, "work teaser fade")}>
      <span className="work-logo" aria-hidden="true">
        <Pot seed={89} />
      </span>
      <p className="work-name">
        <span>
          <span className="tx">{teaser.slice(0, cut)}</span>
          <TrailingDots word={teaser.slice(cut)} />
        </span>
      </p>
    </li>
  );
}

export function StoryItem({
  story,
  index = 0,
}: {
  story: Story;
  /** its place on the page, for the order things come in (reveal.tsx) */
  index?: number;
}) {
  return (
    <li
      {...revealItem(index, "story fade")}
      data-sample={story.sample ? "" : undefined}
    >
      <p className="when">
        <time dateTime={story.date}>{showDate(story.date)}</time>
        <span className="story-event">{story.event}</span>
      </p>
      <h3 className="tx story-title">{story.title}</h3>
      {story.body.map((para, k) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed copy
        <p key={k} className="tx">
          <Linked text={para} seed={191 + k * 7} />
        </p>
      ))}
    </li>
  );
}

/**
 * a post in the blog's list: when, its title and a short preview. a post
 * with a body of its own links to its page here (postPath); one that lives
 * elsewhere links out, as before; one with neither is plain text
 */
export function PostItem({
  post,
  seed,
  index = 0,
}: {
  post: Post;
  seed: number;
  /** its place on the page, for the order things come in (reveal.tsx) */
  index?: number;
}) {
  const words = (
    <span
      className="lnk-t"
      style={{ "--pen": underline(seed) } as React.CSSProperties}
    >
      <span className="tx">{post.title}</span>
    </span>
  );
  const title = post.body?.length ? (
    <NextLink className="lnk" href={postPath(post)}>
      {words}
    </NextLink>
  ) : post.url ? (
    <a
      className="lnk"
      href={post.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {words}
    </a>
  ) : (
    <span className="tx">{post.title}</span>
  );
  const preview = postPreview(post);
  return (
    <li
      {...revealItem(index, "post fade")}
      data-sample={post.sample ? "" : undefined}
    >
      <p className="when">
        <time dateTime={post.date}>{showDate(post.date)}</time>
      </p>
      <h2 className="post-title">{title}</h2>
      {preview ? <p className="tx post-about">{preview}</p> : null}
    </li>
  );
}

/** a list of projects, each with its screenshot on hover */
export function Works({
  list,
  from,
  setHover,
}: {
  list: readonly WorkRow[];
  /** the first underline's seed, so each list wobbles its own way */
  from: number;
  setHover: SetHover;
}) {
  return (
    <ul className="works">
      {list.map((row, i) =>
        "teaser" in row ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed list
          <TeaserItem key={i} teaser={row.teaser} index={i + 1} />
        ) : (
          <WorkItem
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed list
            key={i}
            work={row}
            seed={from + i * 7}
            setHover={setHover}
            index={i + 1}
          />
        ),
      )}
    </ul>
  );
}

/** the three parts in a row, the one you're on marked, the others links */
function PartNav({ current }: { current: PartKey }) {
  return (
    <nav className="part-nav fade" aria-label="Work">
      {PARTS.map((part, i) => (
        <span key={part.key}>
          {i > 0 ? (
            <span className="part-dot" aria-hidden="true">
              ·
            </span>
          ) : null}
          {part.key === current ? (
            <span className="part-here" aria-current="page">
              {part.label}
            </span>
          ) : (
            <NextLink className="lnk" href={part.path}>
              <span className="lnk-t" style={pen(151 + i * 7)}>
                <span className="tx">{part.label}</span>
              </span>
            </NextLink>
          )}
        </span>
      ))}
    </nav>
  );
}

/**
 * one of the three parts: its heading, back to /work or the front page, the
 * row of parts, then what `children` draws. a project or company link there
 * can call setHover to show its screenshot; `previews` are fetched ahead of
 * that
 */
const NONE: readonly (WorkRow | Job)[] = [];

export function PartPage({
  part: key,
  previews = NONE,
  children,
}: {
  part: PartKey;
  previews?: readonly (WorkRow | Job)[];
  children: (setHover: SetHover) => React.ReactNode;
}) {
  const part = PARTS.find((p) => p.key === key) as Part;
  const [hover, setHover] = useState<Hover>(null);
  useEffect(
    () =>
      preload(
        previews.flatMap((w) =>
          "preview" in w && w.preview
            ? [`/images/previews/${w.preview}.webp`]
            : [],
        ),
      ),
    [previews],
  );
  return (
    <Page
      lead={part.lead}
      name={part.name}
      peeking={hover?.open}
      up={{ href: WORK_PATH, label: "work" }}
    >
      <PartNav current={key} />
      {children(setHover)}
      <PixelPreview hover={hover} />
    </Page>
  );
}

/** the hub's list: each part with its drawing and a line on what's there */
export function PartList() {
  return (
    <nav aria-label="Work pages">
      <ul className="works parts">
        {PARTS.map((part, i) => (
          <li key={part.key} {...revealItem(i + 1, "work fade")}>
            <span className="work-logo" aria-hidden="true">
              <SocialSign kind={part.sign} seed={61 + i * 13} />
            </span>
            <p className="work-name">
              <NextLink className="lnk" href={part.path}>
                <span className="lnk-t" style={pen(171 + i * 7)}>
                  <span className="tx">{part.label}</span>
                </span>
              </NextLink>
            </p>
            <p className="tx work-about">{part.line}.</p>
          </li>
        ))}
      </ul>
    </nav>
  );
}
