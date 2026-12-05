# U11: link preview card, icons and page metadata (upgrade card, one lane from `main`, 20 minutes)

This is an upgrade card, written on the day after the product ran end to end. It follows `AGENTS.md` like every card. It adds
new files and edits one existing export, written out under Deliver 3. The demo path of `PRD.md` section 17 works exactly as
before, and no existing test changes its expectation.
This card file arrives untracked in `cards/`: commit it as it is before anything else.

Goal: when the demo link is pasted into a chat or a post, the preview shows a picture, a title and one sentence; the browser
tab shows an icon. Today the app sends a title and a description only. Every picture is drawn by code in this repository:
no image file is brought in.

Read `DESIGN.md` (Tokens, Type, Never) and `app/layout.tsx`.

Deliver:
1. `config/site.json`: `{ "url": "https://redah.sasateguh.com", "name": "Redah", "description": "A disruption desk for
   parcel delivery. It holds the parcel first, then asks the buyer." }`. The address of the public copy and the sentence
   of the preview live here and nowhere in code.
2. Three image routes by Next's file convention, each drawn with `ImageResponse` from `next/og`, default runtime:
   - `app/opengraph-image.tsx`, 1200 by 630, with `alt`, `size` and `contentType` exported. On the floor colour of
     `DESIGN.md`, a sheet in the paper colour holding, in ink: the word "Redah" in the condensed display face at weight
     800, uppercase; under it "A disruption desk for parcel delivery."; under that "It holds the parcel first, then asks
     the buyer."; and at the foot, small, in the secondary ink: "Built with Codex on 5 December 2026, Kuala Lumpur". No
     vermilion, no gradient, no icon, no logo of anyone else. The text is English and fixed: a preview card is not
     translated.
   - `app/icon.tsx`, 64 by 64: the letter "R" in the condensed face, ink on paper, square, no rounding.
   - `app/apple-icon.tsx`, 180 by 180: the same.
   Fonts: read them with `readFile` at render time, the `.woff` files (this renderer does not read `.woff2`):
   `join(process.cwd(), "node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff")` for the
   word and the letter, and `@fontsource/barlow/files/barlow-latin-500-normal.woff` the same way for the three smaller
   lines (check both with `ls`; no `require.resolve`, no `import.meta.url`). If a `.woff` file is not in the package, use
   the renderer's built-in face and say so in `decisions/U11.md`. Never fetch a font or anything else from the network.
   This renderer reads no CSS variable and no Tailwind class: use inline `style` only, with the values of the `DESIGN.md`
   token table as named constants in `src/site/card.ts` (floor `#ebe6d8`, paper `#fffefb`, ink `#141414`, secondary ink
   `#45433d`), next to the fixed lines of text; this card is the one exception to the locale-file rule. Every element with
   more than one child needs `display: "flex"`. Export only `alt`, `size`, `contentType` and the default function from each
   route: no `runtime`, `dynamic` or `revalidate` (the app builds with `cacheComponents`). Because of the file read the
   routes render on request, not at build; that is expected.
3. `src/site/metadata.ts` exports `siteMetadata`: the `title` and `description` the layout has today (`t("app.name")`,
   `t("app.tagline")`) plus `metadataBase` (from `config/site.json`), `applicationName`, `openGraph` (`type` "website",
   `siteName`, the same title, the `description` of `config/site.json`, `locale` "en_MY") and `twitter` (`card`
   "summary_large_image", the same title and description). In
   `app/layout.tsx` the `metadata` export becomes `export const metadata: Metadata = siteMetadata;` and nothing else in
   that file changes.
4. `tests/site/metadata.test.ts`: `config/site.json` holds an absolute https address; `siteMetadata` has a `metadataBase` whose
   `origin` equals it and a Twitter card of `summary_large_image`; the three route files exist. The test imports
   `src/site/metadata.ts`, never `app/layout.tsx` (the layout imports style sheets), and does not render an image.
5. Check by eye on port 3120 (`timeout 300 npx next dev -p 3120`; if the port is busy, print `PORT BUSY 3120` and stop):
   `mkdir -p shots`, then `curl -s -o shots/u11-og.png http://127.0.0.1:3120/opengraph-image`, the same for `/icon` and `/apple-icon`, then `wc -c`
   on the three files and open them with your image viewer. The preview card is a PNG under 300,000 bytes (a chat app shows
   no picture for a heavier one), every line of text is inside the sheet and none is cut, and the display face is Barlow
   Condensed (or you said why not). Then `curl -s http://127.0.0.1:3120/ | grep -o '<meta property="og:[^>]*>'` prints an
   `og:image` whose address starts with `https://redah.sasateguh.com/`. Then stop the dev server by its pid and run `npm run
   build` once: it passes with the three routes.

Done when: `npm run gate -- U11` prints `GREEN`, and your last message gives the byte size of the preview card and says which
face it used.

Out of scope: the public guard (`src/public/**`: on the guarded phone link these routes answer 404, and the server copy
behind the demo address is open); a `robots` file; a manifest; any picture file checked in by hand; the README.

Files you own: `app/opengraph-image.tsx`, `app/icon.tsx`, `app/apple-icon.tsx`, `config/site.json`, `src/site/**`,
`tests/site/**`, `decisions/U11.md`, and the `metadata` export of `app/layout.tsx`. Do not touch anything else, in particular `package.json`
and the lockfile.
Test files that must exist when you finish (`npm test` lists them): `tests/site/metadata.test.ts`.
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
