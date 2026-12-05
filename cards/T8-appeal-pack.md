# T8: seller appeal pack (local lane, after T3 and T4 are merged, only once T5, T6b and T7 are merged)

Goal: one click gives a seller a document they can attach to a late-shipment appeal.

Read `PRD.md` section 9 and `teks/ui-bm-en.md` section "Pack". Tests first from `ujian-tingkah-laku.md` section "Pack".

Deliver:
1. `src/desk/pack.ts`: collect, for a seller and a period, the affected orders with their records, actions, messages and times.
2. `/seller/[id]/pack`: a printable page (print stylesheet, A4, page breaks between sections) in the seller's chosen locale, with
   the sections listed in the PRD; a "download Markdown" link served by `/api/seller/[id]/pack.md`.
3. Locale strings for every heading and column.

Done when: tests show every affected order and every referenced signal appear once; the page prints to PDF from the browser with
readable tables; the Markdown export opens in a text editor with the same content.

Files you own: `src/desk/pack.ts`, `app/seller/[id]/pack/**`, `app/api/seller/[id]/pack.md/**`, `tests/desk/pack.test.ts`, `locales/ms/pack.json` and `locales/en/pack.json`. Do not touch anything else, in particular `package.json`, the lockfile and other cards' folders.
Test files that must exist when you finish (`npm test` lists them): `tests/desk/pack.test.ts`.
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
