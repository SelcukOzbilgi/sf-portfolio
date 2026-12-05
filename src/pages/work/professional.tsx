import { JobItem, PartPage, Works } from "@/components/work";
import { COMPANIES, JOBS } from "@/content/work";

/* where i've worked, as a timeline, and the companies */
export default function Professional() {
  return (
    <PartPage part="professional" previews={COMPANIES}>
      {(setHover) => (
        <>
          <section className="part" aria-labelledby="jobs">
            <h2 id="jobs" className="tx fade">
              Where I've worked
            </h2>
            <ol className="timeline">
              {JOBS.map((job, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed list
                <JobItem key={i} job={job} seed={23 + i * 7} />
              ))}
            </ol>
          </section>
          <section className="part" aria-labelledby="companies">
            <h2 id="companies" className="tx fade">
              Companies
            </h2>
            <Works list={COMPANIES} from={61} setHover={setHover} />
          </section>
        </>
      )}
    </PartPage>
  );
}
