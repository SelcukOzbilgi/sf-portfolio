import { revealItem } from "@/components/reveal";
import { PartPage, PostItem } from "@/components/work";
import { POSTS } from "@/content/work";

/* writing about work and tech, newest first */
export default function Blog() {
  return (
    <PartPage part="blog">
      {() =>
        POSTS.length === 0 ? (
          <p {...revealItem(0, "tx part fade", true)}>Nothing written yet.</p>
        ) : (
          <ol className="posts part">
            {POSTS.map((post, i) => (
              <PostItem
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed list
                key={i}
                post={post}
                seed={131 + i * 7}
                index={i}
              />
            ))}
          </ol>
        )
      }
    </PartPage>
  );
}
