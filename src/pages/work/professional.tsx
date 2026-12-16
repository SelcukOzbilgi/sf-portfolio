import { revealItem } from "@/components/reveal";
import { JobItem, PartPage } from "@/components/work";
import { JOBS } from "@/content/work";

/* where i've worked, as a plain list */
export default function Professional() {
  return (
    <PartPage part="professional" previews={JOBS}>
      {(setHover) => (
        <section className="part" aria-labelledby="jobs">
          <h2 id="jobs" {...revealItem(0, "jobs-label fade")}>
            <span aria-hidden="true">{"// exp"}</span>
            <span className="sr-only">Where I've worked</span>
          </h2>
          <ul className="jobs">
            {JOBS.map((job, i) => (
              <JobItem
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed list
                key={i}
                job={job}
                seed={23 + i * 7}
                setHover={setHover}
                index={i + 1}
              />
            ))}
          </ul>
        </section>
      )}
    </PartPage>
  );
}
