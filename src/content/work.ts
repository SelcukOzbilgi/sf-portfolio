import type { SocialKind } from "@/components/sketch";
import { type Project, SAID_WHO, SHUFLOW, WORK_PART_PATH } from "@/utils/site";

/*
 * everything on the work pages, in one place. /work is a small hub that
 * points at the three parts, each its own page (pages/work/):
 *   professional  /work/professional  where i've worked, as a plain list
 *   hackathons    /work/hackathons    what was built at hackathons, and
 *                                      stories from the events
 *   blog          /work/blog          writing about work and tech
 * edit this file, not the pages.
 *
 * each story and post is one entry below; each string in its `body` is one
 * paragraph of plain text. a bare "saidwho.online" in a paragraph is turned
 * into a link to the site (components/linked.tsx).
 */

export type PartKey = keyof typeof WORK_PART_PATH;

export type Part = {
  key: PartKey;
  path: string;
  label: string;
  /** its drawing, on the hub and in the front page's fan over "work" */
  sign: SocialKind;
  /** one line on what's there, for the hub */
  line: string;
  /** the page's heading, up to the boxed word, and the boxed word */
  lead: string;
  name: string;
};

// the three parts, in the order they're listed everywhere
export const PARTS: readonly Part[] = [
  {
    key: "professional",
    path: WORK_PART_PATH.professional,
    label: "Professional",
    sign: "tie",
    line: "Where I've worked",
    lead: "My day",
    name: "job.",
  },
  {
    key: "hackathons",
    path: WORK_PART_PATH.hackathons,
    label: "Hackathons",
    sign: "laptop",
    line: "What I built at hackathons, and what happened there",
    lead: "Built at",
    name: "hackathons.",
  },
  {
    key: "blog",
    path: WORK_PART_PATH.blog,
    label: "Blog",
    sign: "notebook",
    line: "Writing about work and tech",
    lead: "Here's my",
    name: "blog.",
  },
];

export type Job = {
  /** lowercased on the page, e.g. "Software engineer" */
  role: string;
  org: string;
  /** when it started, yyyy or yyyy-mm; none if not filled in yet */
  start?: string;
  /** when it ended, yyyy or yyyy-mm; none while it's still going on */
  end?: string;
  /** the company's site, if it has one worth linking */
  url?: string;
  /** public/images/logos/<logo>.png */
  logo?: string;
  /**
   * public/images/previews/<preview>.webp, shown on hovering or focusing the
   * company's name, as on the front page
   */
  preview?: string;
};

// professional: where i've worked, newest first, as it's listed
export const JOBS: readonly Job[] = [
  {
    role: SHUFLOW.role,
    org: SHUFLOW.name,
    start: "2026-02",
    url: SHUFLOW.url,
    logo: SHUFLOW.slug,
    preview: SHUFLOW.slug,
  },
];

export type Work = {
  name: string;
  /** what it is, in a few words: "AI automation and digital solutions studio" */
  about: string;
  /** what you were on it: "Founder", "Builder" */
  role: string;
  /** "Company", "Hackathon", "Side project"... */
  kind: string;
  url?: string;
  /** public/images/logos/<logo>.png */
  logo?: string;
  /** public/images/previews/<preview>.webp, shown on hover */
  preview?: string;
};

// the real ones come from site.ts, so their names, links and one-liners
// can't drift from the front page and the json-ld. only hackathon builds are
// listed as projects now (where i've worked is JOBS)
const real = (p: Project): Work => ({
  name: p.name,
  about: p.about,
  role: p.role,
  kind: "Hackathon",
  url: p.url,
  logo: p.slug,
  preview: p.slug,
});

/**
 * a row with only a line on it, for what's on the way: no logo (a pot on
 * the boil sits there instead), link, preview, label or description, and its
 * last word trails off in three hopping dots. it's not a project, so it
 * stays out of the json-ld
 */
export type Teaser = { teaser: string };

/** a row in a list of work: a project, or a teaser */
export type WorkRow = Work | Teaser;

// hackathons: what was built there
export const HACKATHONS: readonly WorkRow[] = [
  real(SAID_WHO),
  // TODO(efe): the other hackathon build is off the site for now; see
  // unannounced/project.ts
  { teaser: "Cooking up the next one" },
];

export type Story = {
  /** the event, e.g. "Some Hackathon 2025" */
  event: string;
  /** yyyy-mm-dd, the day the story is about */
  date: string;
  title: string;
  /** a paragraph a string */
  body: readonly string[];
  /** a made-up entry, shown in grey until it's real */
  sample?: boolean;
};

// hackathons: stories from the events, newest first
export const STORIES: readonly Story[] = [
  {
    event: "Nebius x NVIDIA Global AI Hackathon",
    date: "2026-10-28",
    title: "Three weeks of chasing quotes",
    body: [
      "Quotes travel. Each time one is shared it can lose a word, gain one, or pick up a more famous name. Ask a chatbot where it came from and you get a confident answer, sometimes with a source that doesn't exist. I wanted a tool that reads the pages first and only then says what it found.",
      "So for the Nebius x NVIDIA Global AI Hackathon I built Said Who? on my own in October. The first commit went in on 5 October. On 24 October it reached version 1.0.0, the version I submitted.",
      'It runs six steps: a planner, web search, readers, a checker, a "genealogist" that follows the older books a page cites, and a judge. Every model call goes to an NVIDIA Nemotron model on Nebius Token Factory.',
      "I sent it in on Devpost on 28 October 2026, with a two-minute demo video. The results are still pending; they're due around 25 January 2027.",
    ],
  },
  {
    event: "Nebius x NVIDIA Global AI Hackathon",
    date: "2026-10-24",
    title: "Version 1.0.0, then the fine print",
    body: [
      "Version 1.0.0 was tagged on 24 October, six days before the 30 October deadline.",
      "In the last week I wrote the README's model section, which shows which model does which step, and why, and a summary of what worked and what didn't in the tools.",
      "I also had another AI (OpenAI Codex) check the docs against the code.",
    ],
  },
  {
    event: "Nebius x NVIDIA Global AI Hackathon",
    date: "2026-10-14",
    title: "The run that scored worse",
    body: [
      "On 12 October I ran the whole test set of 20 quotes three ways: with the app's mix of models, with the largest model on every step, and with the small model (Nemotron 3.5 Lightning). The app's mix got 14 of 20 verdicts right, the same as the largest model, at about a tenth of the cost.",
      "Two days and a pile of fixes later, I ran it a third time and got 13 of 20. Four quotes went from wrong to right, and five went from right to wrong.",
      "The fixes weren't useless. With thinking on, the planner and the judge sample a little differently every time, so two runs of the same quote share only a few searches. One run per quote can't tell a fix from chance.",
      "So I also started re-judging: I took the evidence saved from the earlier runs and judged it again, three times each. Right dates went from 70 to 100 of 192.",
      "I also kept ten quotes hidden until the third run, on 14 October, so none of them shaped the code. All ten came back right. Ten is a small sample, and the README says so.",
    ],
  },
];

export type Post = {
  /** yyyy-mm-dd */
  date: string;
  title: string;
  /** a line on what it's about, the post's preview in the list */
  summary?: string;
  /** where it's published, if it lives elsewhere */
  url?: string;
  /**
   * the post itself, a paragraph a string. a post with a body gets its own
   * page at /work/blog/<slug>, the slug made from the title (postSlug)
   */
  body?: readonly string[];
  /**
   * the same post in Turkish, for the EN / TR switch on its page (the list
   * stays English). a post without it has no switch
   */
  tr?: PostText;
  sample?: boolean;
};

/** a post's words in one language */
export type PostText = {
  title: string;
  summary?: string;
  body: readonly string[];
};

/** "Let plain code have the last word" -> "let-plain-code-have-the-last-word" */
export const postSlug = (post: Post) =>
  post.title
    .toLowerCase()
    .replace(/ı/g, "i")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** where a post with a body lives on the site */
export const postPath = (post: Post) =>
  `${WORK_PART_PATH.blog}/${postSlug(post)}`;

/** the preview in the list: the summary, or the start of the first paragraph */
export const postPreview = (post: Post) => {
  if (post.summary) return post.summary;
  const first = post.body?.[0] ?? "";
  if (first.length <= 160) return first;
  return `${first.slice(0, first.lastIndexOf(" ", 157))}…`;
};

/** the posts that have a page of their own */
export const postsWithPages = () => POSTS.filter((post) => post.body?.length);

// blog: writing about work and tech, newest first
export const POSTS: readonly Post[] = [
  {
    date: "2026-12-11",
    title: "Let plain code have the last word",
    summary:
      "Why the step that keeps my AI quote checker honest isn't AI at all.",
    body: [
      'When you ask a model to copy a sentence off a page, it sometimes copies the sentence it expected instead. In Said Who?, a fast model reads each page and copies the line that carries the quote. Once it "tidied" a copied sentence into the quote\'s famous wording. For a tool whose whole job is "is this really on the page?", that\'s the worst possible mistake.',
      "So the step after the readers isn't AI. It's plain TypeScript. It looks for the copied sentence, or a very close match, in the page's own text, ignoring case, accents, punctuation and stray footnote numbers. It also checks that the sentence is the saying and not some other line from the page. It can't be talked into a sentence the page doesn't have.",
      "The judge then sees only pages that passed. Code checks every page the verdict cites. If one wasn't confirmed, the verdict is set aside and written again, so a verdict that leans on an unconfirmed page is never shown.",
      "Dates were the other trap. Pages are full of years: lifespans, the year someone supposedly said it, the year a book was written rather than printed. The checker keeps a date only where its position on the page means something, like in the title, near the top, or next to the sentence.",
      'What I took away: checking beats trusting. The most useful part of the system is the boring code that refuses evidence it can\'t find. And the honest answer is often "contested" or "no known source", so a good tool has to be able to say that too.',
    ],
    tr: {
      title: "Son sözü düz kod söylesin",
      summary:
        "AI ile çalışan alıntı doğrulayıcımı dürüst tutan adım neden AI değil?",
      body: [
        'Bir modelden sayfadaki bir cümleyi kopyalamasını istediğinizde, bazen sayfadakini değil, görmeyi beklediği cümleyi kopyalıyor. Said Who?\'da hızlı bir model her sayfayı okuyup alıntının geçtiği satırı kopyalıyor. Bir keresinde kopyaladığı cümleyi "toparlayıp" alıntının meşhur hâline çevirdi. Bütün işi "bu gerçekten sayfada var mı?" sorusunu cevaplamak olan bir araç için bundan kötü bir hata olamaz.',
        "O yüzden okuyuculardan sonraki adım AI değil, düz TypeScript. Kopyalanan cümleyi ya da ona çok yakın bir eşleşmeyi sayfanın kendi metninde arıyor; büyük-küçük harfi, aksanları, noktalamayı ve araya karışmış dipnot numaralarını yok sayıyor. Cümlenin gerçekten o söz olduğunu, sayfadaki başka bir satır olmadığını da kontrol ediyor. Ona sayfada olmayan bir cümleyi kabul ettirmek mümkün değil.",
        "Ardından hakem model yalnızca bu kontrolden geçen sayfaları görüyor. Kararın kaynak gösterdiği her sayfayı kod kontrol ediyor. Biri doğrulanmamışsa karar kenara konup yeniden yazılıyor; yani doğrulanmamış bir sayfaya dayanan bir karar hiçbir zaman gösterilmiyor.",
        "Öbür tuzak tarihlerdi. Sayfalar yıllarla dolu: doğum ve ölüm yılları, birinin o sözü söylediği varsayılan yıl, bir kitabın basıldığı değil yazıldığı yıl. Kontrol adımı bir tarihi yalnızca sayfadaki yeri bir şey ifade ediyorsa tutuyor; örneğin başlıkta, sayfanın başlarında ya da cümlenin hemen yanında.",
        'Benim çıkardığım ders şu: kontrol etmek, güvenmekten iyidir. Sistemin en işe yarar parçası, bulamadığı kanıtı kabul etmeyen o sıkıcı kod. Dürüst cevap da çoğu zaman "tartışmalı" ya da "bilinen bir kaynak yok"; iyi bir araç bunu da söyleyebilmeli.',
      ],
    },
  },
  {
    date: "2026-12-11",
    title: "Small models read, bigger ones judge",
    summary:
      "Putting each model on the step it suits got as many right verdicts as the biggest model for a tenth of the price.",
    body: [
      "Said Who? makes about 18 model calls per quote. Running all of them on the largest model would be the easy choice, and an expensive one.",
      "So I split the work: a small, fast model (Nemotron 3.5 Lightning) reads up to 20 pages a run, because it has to be cheap; a mid-size model judges; the largest one plans the searches, and steps in only when a verdict fails a check.",
      "On the 20-quote test set on 12 October, that mix got 14 of 20 verdicts right, the same as putting the largest model on every step, at about a tenth of the cost. The largest model still found the earliest date more often: 12 of 19 against 9 of 19.",
      "One swap cost more but fixed a failure: the mid-size model returned a broken plan 7 times in 34, with stray markup in its searches or nothing usable to search. The largest model's 34 plans had none, so planning moved up. That is mostly why a quote cost about 70% more ($0.0076 against $0.0045), and it was still under a cent in tokens.",
      "Two things I'd tell anyone starting out with these models: \"thinking\" is on by default and can eat the whole token budget, so a short structured answer can come back empty; with thinking on, two runs of the same quote aren't the same run, so you have to measure several times before you trust a fix.",
      "Because Token Factory speaks the OpenAI API, moving a step to another model meant changing one model ID. That's what made it cheap to find out which model belongs where instead of guessing.",
    ],
    tr: {
      title: "Küçük modeller okur, büyükler karar verir",
      summary:
        "Her modeli kendine uyan adıma koyunca, en büyük modelle aynı sayıda doğru karara fiyatın onda biriyle ulaştım.",
      body: [
        "Said Who? alıntı başına yaklaşık 18 model çağrısı yapıyor. Hepsini en büyük modelde çalıştırmak kolay bir tercih olurdu, ama pahalı bir tercih.",
        "Bu yüzden işi böldüm: küçük ve hızlı bir model (Nemotron 3.5 Lightning) her çalıştırmada 20 sayfaya kadar okuyor, çünkü bu adımın ucuz olması gerekiyor; orta boy bir model karar veriyor; en büyüğü aramaları planlıyor ve yalnızca karar kontrolden geçemediğinde devreye giriyor.",
        "12 Ekim'de 20 alıntılık test setinde bu karışım 20 karardan 14'ünü doğru verdi; bu, her adıma en büyük modeli koymakla aynı sonuç, üstelik maliyetin yaklaşık onda biriyle. En erken tarihi ise en büyük model yine daha sık buldu: 19 alıntının 12'sinde; karışım 9'unda.",
        "Bir model değişikliği maliyeti artırdı ama bir arızayı giderdi: orta boy model 34 denemenin 7'sinde bozuk bir plan döndürdü; ya aramalarına başıboş markup karışıyordu ya da planda aranabilecek işe yarar bir şey olmuyordu. En büyük modelin 34 planında bu hiç olmadı, o yüzden planlamayı bir üst modele taşıdım. Bir alıntının maliyetinin yaklaşık %70 artmasının ($0.0076'ya karşı $0.0045) asıl sebebi bu; yine de token maliyeti bir sentin altında kaldı.",
        'Bu modellerle çalışmaya yeni başlayan birine söyleyeceğim iki şey var: "thinking" varsayılan olarak açık ve bütün token bütçesini yiyebiliyor, bu yüzden kısa, yapılandırılmış bir cevap boş dönebiliyor; thinking açıkken aynı alıntıyla yapılan iki çalıştırma birbirinin aynısı olmuyor, yani bir düzeltmeye güvenmeden önce birkaç kez ölçmeniz gerekiyor.',
        "Token Factory OpenAI API'siyle uyumlu olduğu için bir adımı başka bir modele taşımak, tek bir model ID'sini değiştirmek demekti. Hangi modelin hangi adıma uyduğunu tahmin etmek yerine deneyerek bulmayı ucuzlatan da buydu.",
      ],
    },
  },
];
