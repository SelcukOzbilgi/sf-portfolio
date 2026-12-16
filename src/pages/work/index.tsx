import { useRouter } from "next/router";
import { useEffect } from "react";
import { Page } from "@/components/page";
import { revealItem } from "@/components/reveal";
import { PartList } from "@/components/work";
import { PARTS } from "@/content/work";

/*
 * /work: a small hub. one line, then the three parts, each its own page
 * (see components/work.tsx and content/work.ts).
 */

export default function WorkHub() {
  const router = useRouter();

  // the parts used to be sections of this page: an old link to one
  // (/work#hackathons) goes on to its page instead, on load or when only
  // the hash changes
  useEffect(() => {
    const goOn = () => {
      const was = window.location.hash.slice(1);
      const part = PARTS.find((p) => p.key === was);
      if (part) router.replace(part.path);
    };
    goOn();
    window.addEventListener("hashchange", goOn);
    return () => window.removeEventListener("hashchange", goOn);
  }, [router]);

  return (
    <Page lead="Here's my" name="work.">
      <p {...revealItem(0, "tx part fade hub-line", true)}>
        In three parts: what I do for a living, what I build for fun, and what I
        write down.
      </p>
      <PartList />
    </Page>
  );
}
