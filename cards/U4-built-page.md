# U4: `/built`, the day's Codex runs drawn as lanes (upgrade card, one lane from `main`, 25 minutes)

This is an upgrade card, written on the day after the product ran end to end. It follows `AGENTS.md` like every card. It adds
new files only, apart from the locale keys named at the end. The demo path of `PRD.md` section 17 works exactly as before, and
no existing test changes its expectation. This card file arrives untracked in `cards/`: commit it as it is before anything
else.

Goal: one page shows how this product was built today: every Codex run as a bar on a time axis, one row per lane, the runs
the gate sent back drawn differently from the runs that passed, then the totals and the compiles Codex did inside the product.
The stage frames it as its last beat, so the presenter talks about Codex over the product's own record of the day.

Read `DESIGN.md` (Layout, Type, Presenter stage, Never), `README.md` (How Codex was used) and card W.

Deliver:
1. The data is one file, `data/codex-runs.json`, which this card does not write: the log thread writes it at 15:00 from the
   day's records, beside `codex-log.md`. Its shape, checked with Zod in `src/built/runs.ts`: `date` (a string, "2026-12-05"); `runs`, a list of `{ lane, card,
   attempt, started, finished, result, tokens }` where `lane` and `card` are strings, `attempt` is a number, `started` is
   "HH:MM" in Malaysia time, `finished` is "HH:MM" or null, `result` is one of `passed`, `sent_back` or `waited`, and `tokens`
   is a number or null; `compiles`, a list of `{ started, seconds, tests }` for the runs the Codex SDK did inside the product
   (`started` "HH:MM", `seconds` a number, `tests` a string like "72/72" or null); and `totals` with `cards`, `runs`,
   `sent_back`, `merges`, `tests` and `tokens`, each a number or null. The log leaves blank what its records do not hold, so
   the check is lenient: unknown keys are ignored, a run that does not match is left out alone, a null total is not drawn,
   and a run without `finished` is drawn 3 px wide. `loadRuns()` returns null only when the file is missing, is not JSON or
   holds no run that matches. The file appears after the app was built, so the page reads it on each request, after `await
   connection()` inside a `<Suspense>` child, never at build time (a page that read a file while prerendering answered with
   the empty state forever in practice).
2. `src/built/layout.ts`: `layoutRuns(runs, width, height)` returns, with no DOM, the rows (one per lane, ordered by each
   lane's first start), the time axis (from the earliest start rounded down to the hour to the latest finish rounded up to the
   half hour, with a tick at each hour) and for each run its x, its width (3 px at least) and its row. The rows share the
   height equally, between 10 and 18 px each.
3. `/built`: the tape headline `built.title` ("Built today <b>by Codex.</b>" / "Dibina hari ini <b>oleh Codex.</b>", T4's
   `tape.tsx`, never redrawn), then the lead `built.lead` at 16 px, written exactly so: "Every bar is one Codex run on one task
   card. A solid bar passed the gate. An outlined bar was sent back and ran again." / "Setiap bar ialah satu larian Codex atas
   satu kad tugas. Bar pejal lulus gerbang. Bar bergaris luar dipulangkan dan dijalankan semula." Then the chart as one SVG
   drawn from `layoutRuns`: at the left of each row the lane's card id in condensed 700, the hour ticks with their labels in
   mono, a passed run as a solid ink bar, a run that was sent back as an outlined bar with a diagonal hatch, a run that waited
   on a rate limit as a dotted outline; no colour tells them apart, and the key under the chart names the three in words
   (`built.key.passed` "passed the gate" / "lulus gerbang", `built.key.sent_back` "sent back" / "dipulangkan",
   `built.key.waited` "waited for quota" / "menunggu kuota"). Then, between two floor rules, the totals as five numbers at 40
   px in condensed 800 with a 15 px label each (`built.total.cards` "task cards" / "kad tugas", `built.total.runs` "Codex runs"
   / "larian Codex", `built.total.sent_back` "sent back by the gate" / "dipulangkan gerbang", `built.total.tests` "tests" /
   "ujian", `built.total.tokens` "tokens" / "token"). Then one line per compile under the label `built.inside` ("Inside the
   product" / "Di dalam produk"): `built.compile`, "{started}: the Codex SDK wrote a playbook in {seconds} s, tests {tests}." /
   "{started}: Codex SDK menulis playbook dalam {seconds} s, ujian {tests}." Then the paragraph `built.how` at 15 px in
   secondary ink, written exactly so: "The team lead set the direction, the scope and the demo. Every card passed the gate before it
   was merged. Codex wrote every line of code, including the gate." / "Ketua pasukan menetapkan hala tuju, skop dan demo.
   Setiap kad melepasi gerbang sebelum digabung. Codex menulis setiap baris kod, termasuk gerbang itu."
   Without a readable file the page prints only the headline and `built.none` ("The log is written at 15:00 from the day's
   records." / "Log ditulis pada 15:00 daripada rekod hari itu."), never an error page.
4. Framed (`embed=1`, as the stage frames a wide beat at 1,492 × 624): no header, the tape left out (the stage has its own),
   and the lead, the chart, the totals, the compiles and the paragraph all end inside the frame without scrolling, for up to 30
   lanes; framed, only the two newest compiles are listed.
5. Stage text for the director, who adds the beat after the data file exists (add these keys to `locales/en/stage.json` and
   `locales/ms/stage.json`, and nothing to `config/stage.json`): `stage.beat.built.headline` "Built today. <b>Every line by
   Codex.</b>" / "Hari ini. <b>Semua kod oleh Codex.</b>" and `stage.beat.built.caption` "Every bar is one Codex run; outlined
   bars were sent back by the gate." / "Setiap bar satu larian Codex; bar bergaris luar dipulangkan oleh gerbang."
6. Visual check on port 3114 (`timeout 300 npx next dev -p 3114`; if the port is busy, print `PORT BUSY 3114` and stop): write
   a sample `data/codex-runs.json` for the shots only (24 runs in 18 lanes between 10:00 and 15:20, three of them sent back,
   one that waited, two compiles) and delete it before you commit (`git status --short` must not list it). Take `npx playwright
   screenshot --viewport-size=1492,624 'http://127.0.0.1:3114/built?embed=1' shots/u4-built-framed.png`, the page at
   `--viewport-size=1440,900` into `shots/u4-built.png`, and `--device="iPhone 13" --full-page` into
   `shots/u4-built-iphone.png` (on a phone the chart scrolls sideways inside its own box and the page does not). Open them with
   your image viewer: every bar sits on its row inside the axis, no label covers a bar, the three kinds of bar can be told
   apart without colour, and in the framed shot the paragraph's last line is inside the frame. Never run `npx playwright
   install`.

Done when: `npm run gate -- U4` prints `GREEN`; `layoutRuns` on runs written inside the test gives the rows, the axis and the
bar positions computed by hand; `loadRuns()` returns null for a missing file and for a file that does not match; `/built`
renders with a sample file and without one, in both locales.

Out of scope: writing `data/codex-runs.json` or `codex-log.md` (the log thread does), the header's tabs, the landing page,
`config/stage.json`.

Files you own: `app/built/**`, `src/built/**`, `locales/ms/built.json`, `locales/en/built.json`, `tests/built/**`,
`decisions/U4.md`. Files of other cards you may edit, and only for the lines this card names: `locales/ms/stage.json` and
`locales/en/stage.json` (add the four keys of item 5 only). Do not touch anything else, in particular `package.json`, the
lockfile and other cards' folders.
Test files that must exist when you finish (`npm test` lists them): `tests/built/layout.test.ts`, `tests/built/runs.test.ts`.
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
