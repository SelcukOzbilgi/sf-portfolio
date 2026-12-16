import { revealItem } from "@/components/reveal";
import { PartPage, StoryItem, Works } from "@/components/work";
import { HACKATHONS, STORIES } from "@/content/work";

/* what was built at hackathons, then stories from the events */
export default function Hackathons() {
  return (
    <PartPage part="hackathons" previews={HACKATHONS}>
      {(setHover) => (
        <>
          <section className="part" aria-labelledby="built">
            <h2 id="built" {...revealItem(0, "tx fade", true)}>
              What I built
            </h2>
            <Works list={HACKATHONS} from={103} setHover={setHover} />
          </section>
          {STORIES.length > 0 ? (
            <section className="part" aria-labelledby="stories">
              <h2
                id="stories"
                {...revealItem(HACKATHONS.length + 1, "tx fade", true)}
              >
                From the events
              </h2>
              <ol className="stories">
                {STORIES.map((story, i) => (
                  <StoryItem
                    // biome-ignore lint/suspicious/noArrayIndexKey: fixed list
                    key={i}
                    story={story}
                    index={HACKATHONS.length + 2 + i}
                  />
                ))}
              </ol>
            </section>
          ) : null}
        </>
      )}
    </PartPage>
  );
}
