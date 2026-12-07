import { ScrollTimeline } from "@/components/ui/scroll-timeline";
import { PartPage, Works } from "@/components/work";
import { COMPANIES, MILESTONES, TIMELINE_IMAGE } from "@/content/work";

// "2021 – now": from the first start to today, or to the last one if
// nothing is still going on
const year = (start?: string) => start?.slice(0, 4);
const first = year(MILESTONES.find((m) => m.start)?.start);
const ongoing = MILESTONES.some(
  (m) => m.start === undefined || m.when.endsWith("present"),
);
const last = year(MILESTONES.findLast((m) => m.start)?.start);
const PERIOD = first ? `${first} – ${ongoing ? "now" : last}` : undefined;

/* where i've worked, as a timeline that slides by, and the companies */
export default function Professional() {
  return (
    <PartPage part="professional" previews={COMPANIES}>
      {(setHover) => (
        <>
          <ScrollTimeline
            title="Where I've worked"
            period={PERIOD}
            stops={MILESTONES}
            image={TIMELINE_IMAGE}
          />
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
