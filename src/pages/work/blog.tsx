import { PartPage, PostItem } from "@/components/work";
import { POSTS } from "@/content/work";

/* writing about work and tech, newest first */
export default function Blog() {
  return (
    <PartPage part="blog">
      {() =>
        POSTS.length === 0 ? (
          <p className="tx part fade">Nothing written yet.</p>
        ) : (
          <ol className="posts part">
            {POSTS.map((post, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: fixed list
              <PostItem key={i} post={post} seed={131 + i * 7} />
            ))}
          </ol>
        )
      }
    </PartPage>
  );
}
