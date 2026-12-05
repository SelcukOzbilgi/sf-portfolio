import { PartPage, StoryItem, Works } from "@/components/work";
import { HACKATHONS, STORIES } from "@/content/work";

/* what was built at hackathons, then stories from the events */
export default function Hackathons() {
  return (
    <PartPage part="hackathons" previews={HACKATHONS}>
      {(setHover) => (
        <>
          <section className="part" aria-labelledby="built">
            <h2 id="built" className="tx fade">
              What I built
            </h2>
            <Works list={HACKATHONS} from={103} setHover={setHover} />
          </section>
          {STORIES.length > 0 ? (
            <section className="part" aria-labelledby="stories">
              <h2 id="stories" className="tx fade">
                From the events
              </h2>
              <ol className="stories">
                {STORIES.map((story, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: fixed list
                  <StoryItem key={i} story={story} />
                ))}
              </ol>
            </section>
          ) : null}
        </>
      )}
    </PartPage>
  );
}
