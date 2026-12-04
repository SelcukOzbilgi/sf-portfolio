# Selçuk Efe Özbilgi — personal site

A one-page personal site: a name, a few short paragraphs, hand-drawn signs, and a street cat running along the bottom. Nothing scrolls; the text scales to fit the window.

> Work in progress (local MVP). The domain, share image and public email are not decided yet; see the `TODO(efe)` comments.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000. `npm run lint` runs Biome.

## Where the content lives

| To change | Edit |
|---|---|
| Name, site URL, description, profiles, projects | [`src/utils/site.ts`](src/utils/site.ts) |
| Greeting, name and the three paragraphs | `GREETING`, `NAME` and `COPY` in [`src/pages/index.tsx`](src/pages/index.tsx) |
| What search engines are told | [`src/utils/structured-data.ts`](src/utils/structured-data.ts) (built from `site.ts`) |
| Domain in static files | [`public/robots.txt`](public/robots.txt), [`public/sitemap.xml`](public/sitemap.xml) |

## Stack

Next.js 16 (pages router), React 19 with the React Compiler, TypeScript, Tailwind 4 and one hand-written stylesheet, rough.js for every sketched line.

## Credits

- Design and code come from [nithinaru/sf-portfolio](https://github.com/nithinaru/sf-portfolio) by Nithin Aruswamy, used under the [MIT licence](LICENSE). The original author's words, name, share image and project screenshots have been removed; the copyright notice in `LICENSE` stays as the licence requires.
- Fonts: Besley by indestructible type*, Necto Mono and Apfel Grotezk by Collletttivo (SIL OFL 1.1).
