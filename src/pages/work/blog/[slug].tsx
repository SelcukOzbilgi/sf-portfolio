import type { GetStaticPaths, GetStaticProps } from "next";
import { Page } from "@/components/page";
import { PostArticle } from "@/components/post-page";
import { postSlug, postsWithPages } from "@/content/work";
import { type PageMeta, SITE_TITLE, WORK_PART_PATH } from "@/utils/site";

/*
 * one blog post on a page of its own, at /work/blog/<slug>. only posts with
 * a body get one (content/work.ts); any other slug is the 404. _app.tsx
 * takes the <title> and description from `meta`.
 */

type Props = { slug: string; meta: PageMeta };

export const getStaticPaths: GetStaticPaths = () => ({
  paths: postsWithPages().map((post) => ({
    params: { slug: postSlug(post) },
  })),
  fallback: false,
});

export const getStaticProps: GetStaticProps<Props> = ({ params }) => {
  const post = postsWithPages().find((p) => postSlug(p) === params?.slug);
  if (!post) return { notFound: true };
  return {
    props: {
      slug: postSlug(post),
      meta: {
        title: `${post.title} — ${SITE_TITLE}`,
        description: post.summary ?? post.body?.[0] ?? post.title,
      },
    },
  };
};

export default function BlogPost({ slug }: Props) {
  const post = postsWithPages().find((p) => postSlug(p) === slug);
  if (!post) return null;
  return (
    <Page
      lead="Here's my"
      name="blog."
      up={{ href: WORK_PART_PATH.blog, label: "blog" }}
    >
      {/* a fresh article per post, so nothing carries over from the last one */}
      <PostArticle key={slug} post={post} />
    </Page>
  );
}
