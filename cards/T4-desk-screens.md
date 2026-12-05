# T4: desk screens (local lane, after T0, 10:20 to 11:20; round 2 in the same lane after T1 to T3 are merged)

Goal: the three screens in `PRD.md` section 10, in Malay and English, usable on a phone.

Read `PRD.md` sections 8, 9, 10, `DESIGN.md`, `src/lib/types.ts` and `teks/ui-bm-en.md` (all copy). The look of `/ops`, of the
desk as the presenter stage frames it (wide on a beat without phones and 900 px beside the phones), of the floor with the
bulletin sheet under it beside the compiler view, of `/seller/[id]` and of the replay summary (framed wide) comes from the text
of `DESIGN.md` and its two layout sketches (`/ops` at 1,440 px and `/stage` at 1,536 × 864). Tests first from `ujian-tingkah-laku.md` section
"Screens" (view-model tests and a render smoke test per page: no DOM library is installed, so render components to a string with
`renderToStaticMarkup` from `react-dom/server`; a component that uses Next's router needs `vi.mock("next/navigation")`).
Loading states are wordless skeletons (screen-reader text only), because a `<Suspense>` fallback renders before the locale cookie is
read; data errors are caught in the server component and rendered with the locale's error copy (no `error.tsx`, which runs in the
browser without the locale).
Read data only through functions exported by T1 to T3 (`latestSignals`, `activeRecordsByDistrict`, `affectedOrders`,
`orderWithAudit`, `latestProposals`, `openEscalations`, `listPlaybooks`; their cards name them), and T6's `latestApproval` for
`?replanned=1`. Until they are merged, render from
a typed fixture module `src/desk/_fixtures.ts` that you own. The swap to the real functions is a second pass after T1 to T3 are
merged (the director sends "Continue card T4: T1 to T3 are merged; swap the desk to the real functions and do item 7");
in practice no parallel lane could do it earlier.

Deliver:
0. The UI kit first, in its own commit before any screen: `npx shadcn@4.24.1 init -d -b radix --no-monorepo` (the version the rehearsal
   resolved; never `@latest`), then `npx shadcn@4.24.1 add <parts> -y` with button, badge, table, tabs, select, dialog, sheet, input, textarea, tooltip, card,
   separator, scroll-area, skeleton, dropdown-menu, toggle-group, switch, alert, sonner (measured 24 Nov 2026: about two
   minutes, build green); the `DESIGN.md` tokens in `app/globals.css`, with `--radius: 0px`; the three typefaces from the
   packages T0 installed: `app/layout.tsx` imports `@fontsource/barlow/500.css`, `@fontsource/barlow/600.css`,
   `@fontsource/barlow/700.css`, `@fontsource/barlow-condensed/700.css`, `@fontsource/barlow-condensed/800.css` and
   `@fontsource-variable/jetbrains-mono`, the template's Geist import and its `className` variables removed, and in the `@theme
   inline` block of `app/globals.css` the families written in full (`--font-sans: "Barlow", ui-sans-serif, system-ui,
   sans-serif`, `--font-mono: "JetBrains Mono Variable", ui-monospace, monospace` and `--font-display: "Barlow Condensed",
   "Barlow", sans-serif`; in practice `shadcn init` left `--font-sans` pointing at nothing and every screen fell back to the
   system font, `ujian` 32j); add to the `@theme inline` block that `shadcn init` wrote and keep its `--color-*` lines (a
   practice build replaced the block, and every default Button lost its yellow fill). Besides T0 you are the only card that
   installs packages, and only the shadcn/ui parts. Then the shared pieces of the floor in `components/floor/`, each a component
   other cards import and never redraw: `tape.tsx` (`<Tape size parts>`: `size` is `desk`, `stage` or `hero`; `parts` is a list
   of `{ text }`, `{ text, stress: true }` and `{ count, stress? }`, and a `count` part shows its number counting), `belt.tsx`
   (the belt, the gate with its source lamps, the exit housing), `lanes.tsx` (the four lanes with their boxes, counts and names;
   it takes the lane names and the lane data as props, so the landing page and the framed desk reuse it), `note.tsx` (the
   consignment note), `sheet.tsx` (the bulletin sheet), `stamp.tsx` and `barcode.tsx` (Code 128, code set B, as SVG rectangles;
   `ujian` 32o); beside them `components/count-up.tsx` (the hook `useCountUp(value)` and the component `<CountUp value>`). And
   in `src/desk/` the function `deskHeadline(db, at?)`: what `boardHeadline` returns, read straight from the database or from
   one hour of the replay file, so the stage and the landing page get the headline counts without building a board.
1. `/ops`: the tape headline and the lead under it (`DESIGN.md`, Tape headline and Lead: `boardHeadline(board, orders)` in
   `src/desk/` returns which of `ops.headline.one`, `ops.headline.many` or `ops.headline.clear` to use, the record type when
   there is one, the district and order counts, and the four response counts by status among the orders that need action; the
   page only prints it; `ujian` 32i), the floor (`DESIGN.md`, Floor: `floorLanes(db, at?)` in `src/desk/` returns, for the four
   statuses in the order asked, held, redirected, escalated, the ids of the orders in that lane ordered by the audit `rowid`
   that gave each order its status, the cause of the newest box of each lane (`reply` when that order has a buyer's reply newer than its previous audit entry,
   otherwise the type of the record its playbook acted on, from the audit entry's `disruption_ids`), the count of orders Redah looked at and lets go ahead (action
   `deliver_as_normal`), and for each official source whether the snapshot
   holds a record from it; the count and name of each lane link to `/ops?status=<status>#orders` and the order lines inside a
   lane are links of their own; `ujian` 32m; `laneChanges(first, now)` beside it gives each lane's change tag from the counts at first load, which the lanes
   keep in client state like the changed marks, and no tag while an hour is viewed, `DESIGN.md` Lanes, `ujian` 32v), the hour chips at the top of the floor, the consignment note (`DESIGN.md`,
   Consignment note: `latestOrder` in `src/desk/` builds its lines for the order named by `?order=<id>` and otherwise for the
   newest handled one (only the first agent message of a thread, the question, gives the "asked" line; a confirmation that follows
   a buyer's reply prints no line of its own: in practice it was printed as a second "question sent" line after the reply); from `src/desk/_fixtures.ts` in the first pass, and the 14:00 pass of item 9 swaps it to T3's audit trail
   and T5's messages; `ujian` 32l and 32n) and the district list whose rows link to `/ops?district=<district>#orders` (`ujian`
   32k), map (SVG from `data/ref/peta-semenanjung.json`, district centroids computed from the station registry, a square marker
   by level; after each district name its count of orders that need action, the same number as the list, and relief centres as
   the small square with the letter R and no number, `DESIGN.md`), the signals sheet, affected-orders table with filters and an
   audit drawer (chips naming who decided each step, `PRD.md` section 10), escalation queue with resolve actions, paste-bulletin
   box that calls `/api/bulletin` (yours: it calls T1's `normaliser.ts` and `store.ts`) and lists the records returned, with the
   `ops.bulletin.recorded` label when they came from the recorded run (fake model); a "write a playbook" button appears when a
   record type has no enabled playbook, beside an editable field holding that type's `config/compiler.json` `policy_intents`
   text (`ops.bulletin.intent`); it posts the record and the intent to `/api/compile` which T6 implements, show a disabled state
   until then), playbook list with enable and disable, last replay summary panel reading `/api/replay/latest`: an array with one
   object per policy carrying the metric names of `PRD.md` section 12 (empty state until T7 implements the route).
2. `/seller/[id]`: affected orders with signal, action, messages, timestamps; a "download appeal pack" button linking to
   `/seller/[id]/pack` (T8 implements; show the link); laid out as `DESIGN.md` (Seller page): the evidence sheet with its cited
   signals and stamp, the followed parcel's row marked; the replay summary panel as `DESIGN.md` (Replay summary): three taped
   lanes, one per policy, and the two comparison boxes.
3. `/chat/[orderId]`: the thread as the buyer sees it, a reply box posting to `/api/chat/[orderId]` (T5 implements; show messages
   from the database now). While a reply is being sent the text field and the Send button are disabled, and only the text that was
   sent is cleared (in practice the field was emptied when the first answer came back and a second reply typed meanwhile was lost);
   the form has `noValidate`, and an empty reply shows a line from the locale files, never the browser's own tooltip (an English
   "Please fill out this field." appeared on the Malay page). Message text is 17 px and the layout holds at 320 px wide, because the presenter stage shows this page
   in a small phone (`DESIGN.md`, Presenter stage).
4. API routes the screens need for reading data; view models in `src/desk/`.
5. The affected-orders table shows orders that need action by default, `watch`-tagged ones behind a switch, in pages of 50 rows
   (20 cards at 390 px) with "Show more" (`DESIGN.md`). Every string through `t()`; your pair `locales/ms/desk.json` and
   `locales/en/desk.json` complete; empty, loading and error states; sticky table headers; 390 px layout; keyboard focus
   visible.

6. First pass, layout and details (`PRD.md` section 10, `DESIGN.md`): the page order is tape headline, lead sentence
   (`ops.lead`), hour chips, floor, consignment note, district list, map and escalation queue beside the signals, paste a
   bulletin beside the playbooks (5 : 7, also at the framed width), the replay summary, then the table; at 1024 px and wider the
   district list sits to the left of the note (a grid, not a change of markup order). Each bulletin record shows its quote and
   its confidence line (`ops.bulletin.confidence_applied` or `ops.bulletin.confidence_review`) and, for a needs-review record
   with a known district, a Confirm button posting to `/api/bulletin/confirm` (yours; it calls T1's `confirmRecord`). The
   "Compile run" roll under the playbooks reads `/api/compile/<runId>/events` (T6) every 2 seconds while a run is open and
   prints one line per step with its elapsed time in mono and its kind as a small label; "View code" opens a Sheet with the two
   files from `/api/compile/<runId>/code` (T6). When the latest run failed or passed `compile_timeout_s`, the roll ends with an
   outline button "Use the 15:00 run" (`ops.compile.use_rehearsal`) posting to `/api/compile/replay` (T6), disabled while
   `config/compiler.json` `rehearsal` is empty; the replayed run opens with the row `ops.compile.replayed`. Until T6 is merged,
   render all of it from `src/desk/_fixtures.ts`.
7. Second pass (with the swap after T1 to T3 are merged; the hour chips after T7 is merged): the screens re-read their data
   every `refresh_seconds` (`config/desk.json`) while the tab is visible, in every view, framed or not and with any query
   (`follow=bulletin` is not a special case: a practice build refreshed only there, and the framed desk stood still while the
   buyer's phone beside it changed) (a small client component calling `router.refresh()`,
   paused when the tab is hidden; the `/chat` reply box stays a client component so text being typed and its focus survive each
   refresh, as measured on 25 Nov 2026 in the practice build in Chromium and WebKit); rows whose latest audit `rowid` (T3's
   `latestProposals`) is above the highest one seen at first load are marked changed with `ops.table.changed`; after an
   approval, "Show N replanned" (`ops.table.show_replanned`) filters to the order ids of T6's `latestApproval`; the address
   keeps the view (`?district=<district>`, `?status=<status>`, `?panel=bulletin`, `?panel=replay`, `?order=<id>`,
   `?order=<id>&audit=1`, `?replanned=1`, `?at=<HH:MM>`, `?follow=bulletin`, `?only=compiler`); the audit entry for a classified
   reply shows `ops.audit.model_read` and, when the district has a JKM record, `ops.audit.jkm_check`; the hour chips read
   `/api/replay/hours` (T7), show its last five hours, redraw the floor (the lanes from the statuses the hour's entry gives its
   orders, the lamps from its sources), the district list (at 1024 px and wider with each district's evidence from the hour's
   entry in place of its unit bar), the map and the table from that hour, turn the clock line into the replay banner
   (`ops.time.viewing`), leave out the consignment note while an hour is viewed, and are hidden when the route returns nothing.

8. Motion (`DESIGN.md` section Motion): the moments listed there for the desk and nothing else (the stage's own moments belong
   to card P), with `prefers-reduced-motion` honoured. The lanes are a client component that keeps its boxes keyed by order id
   across refreshes, so a box whose order changes lane travels to its new place and a new box drops in (measure the box before
   and after the update, then animate `transform` only). The counting hook and the lanes live in `components/` so the landing
   page and the stage can use them too. Framed mode: when a page's address has `embed=1` (the presenter stage of card P frames
   the desk, the chat and the rider screen), the header and navigation are not rendered and the page fills its frame (practice
   build, 28 Nov 2026: every frame repeated the full header). A framed page hides its scrollbar and still scrolls, and every
   link and every hour chip inside it keeps `embed=1` (and the hour in view), so a click never brings the header back into a
   frame. `/ops` framed also leaves out its tape and its lead and starts with the floor, uses the short lane names
   (`ops.lane.*`) and the framed lane sizes (`DESIGN.md`, Presenter stage: fixed widths, never taller, and the box size from
   `laneBoxSize(counts, columns, rows)` in `src/desk/`, which returns `large`, `medium` or `small`: the largest size at which
   every lane's boxes fit its columns in the rows given for that size, 7, 9 or 14 at 900 px and 5, 7 or 11 at 1,492 px;
   `ujian` 32r); at 1,492 px it draws the district list in two columns with its evidence in the latest view too, and no note; draws the note without its title row and with five
   log lines at most, 22 px under the lanes with the followed parcel standing on it and the empty outline in the place it left
   (`DESIGN.md`, Lanes; never a second ringed box), and tells the stage what it shows: after each render a small client
   component posts `{ type: "redah:desk", at, orders, districts }` to `window.parent` with its own origin as the target, where
   `at` is the hour shown or `demo_now` as an ISO timestamp with its offset (`2026-11-17T13:14:00+08:00`) and the other two are
   the headline counts. `deskReport(headline, at)` in `src/desk/` builds that object; nothing else crosses the frame. The
   compiler view: `/ops?only=compiler` renders the playbooks and the compile run and nothing else of the desk (`DESIGN.md`,
   Compiler view; `ujian` 32q); the stage frames it beside the floor, so Approve there must show on the framed floor within one
   refresh. What the desk follows: `followTarget(db, query)` in `src/desk/` returns the order to follow or the bulletin to show,
   and the page only prints it: the order named by `order=<id>`; with `follow=bulletin`, the newest stored bulletin (its text,
   its records, the enabled playbook of their type or null) until that playbook's approval has replanned orders from it, and
   from then on the newest of those orders (from T6's `latestApproval`); otherwise the order with the newest audit entry that changed an order. For a
   bulletin the desk draws the sheet of `DESIGN.md` in the note's place, at every width, and rings no parcel (`ujian` 32s). A
   box whose order is marked changed (`ujian` 32c) has the vermilion edge of `DESIGN.md`, and a note line whose time equals the
   line above it prints no time (`ujian` 32u). In Need your decision the Decide button links to the escalation queue, whose
   section has the id `escalations` (`DESIGN.md`, Lanes; not in a framed page; `ujian` 32t).
9. Visual check, at the end of the second pass and again when the director asks at 14:00 (that pass also swaps every panel still
   on `src/desk/_fixtures.ts` whose card is merged by then, such as the hour chips and the replay panel of T7, and leaves
   `app/chat/**` and the chat thread list to card V, which edits them in parallel): first fill this worktree's database, which starts empty (`.data/` is not in git): `npm run demo-reset`, or before card T6b is merged `npm run seed && npm run poll`; then start the app on port 3101 (`timeout 300 npx
   next dev -p 3101`, which stops itself after five minutes because a later sandboxed command cannot kill it by id; if the port
   is busy, print `PORT BUSY 3101` and stop), take `npx playwright screenshot --viewport-size=1440,900 http://127.0.0.1:3101/ops
   shots/ops-desktop.png` and the same with `--device="iPhone 13" --full-page` into `shots/ops-iphone.png` (a shot taller than
   32,767 px fails: take it without `--full-page` then, and never change spacing or drop content to fit a screenshot), also
   `--viewport-size=900,624 'http://127.0.0.1:3101/ops?embed=1'` into `shots/ops-framed.png` and `--viewport-size=540,616
   'http://127.0.0.1:3101/ops?only=compiler&embed=1'` into `shots/ops-compiler.png` (a waiting Approve button there has the
   yellow fill; then write a run of 35 steps into this lane's database for the check, with a short script in `shots/` that
   inserts 22 command lines, 5 Codex messages, 3 file changes and the compiler's own steps with the tests passed, and take the
   same shot into `shots/ops-compiler-35.png`: "Approve", the newest line and the stamp are all inside the 540 × 616 frame and
   the playbooks stand where they stood with a short run; `DESIGN.md`, Compiler view) (also `/chat/<an order id>`, and at `--viewport-size=1492,624` `/seller/<a seller id with
   affected orders>?embed=1` into `shots/seller-framed.png` and `/ops?panel=replay&embed=1` into `shots/replay-framed.png`: the
   sheet's rows, its cited signals and its stamp, and the replay plot with its three parcels and its three boxes, end inside the
   frame), open them with your
   image viewer and compare them with `DESIGN.md` and its two layout sketches, first check the
   typefaces (the tape and the lane counts must be in Barlow Condensed and the sentences in Barlow; a system font means the font
   imports or the `@theme inline` names of item 0 are wrong, and that is fixed before anything else), then check the colours
   against the rule of three in `DESIGN.md` (vermilion only on the followed parcel and what happened to it), then list the five
   largest differences (layout, spacing, type size, colour, a missing element) and fix them (the default locale comes from `T0`,
   so it is not a difference to fix: on 28 Nov 2026 a visual pass on the practice build changed it); then take the screenshots
   again and check once more. `shots/ops-framed.png` shows the hour chips, the belt, the four lanes and the whole note with the
   followed parcel standing on its top edge under its lane, without a sideways scroll, a tab or a line from a box to the note;
   the parcel covers no letter of the note, and the note's stamp and barcode are whole. In every shot the page carries no Next.js
   issue badge: a red "1 Issue" pill at the bottom left means the page read the clock or made an id while prerendering (`new
   Date()`, `randomUUID()` outside the per-request part); move that read after `await connection()` inside the `<Suspense>` child
   and take the shot again (in practice every desk frame on the stage carried it). In `shots/ops-framed.png` nothing that follows
   the note (or the bulletin sheet) shows inside the 624 px frame: a group title cut in half at the bottom edge is a difference.
   Take `shots/ops-framed.png` once more after an approval: the change tag of the lane that grew stands inside its lane beside the
   count, and the followed parcel covers no letter of the tag or the note (in practice the tag was drawn under the lane's tape, on
   top of the note). Take `shots/ops-framed.png` once more for an order whose note carries six log lines: the stamp covers no
   letter of a log line (in practice the stamp hid the end of the last one). In `shots/ops-compiler.png` before any run, the
   roll's empty-state sentence runs across the roll's width on one or two lines (in practice it was set in the time column and
   printed one word per line). Never run `npx playwright install`: the
   browser is already on the laptop and the download is about 200 MB.

Done when: all three screens render the fixture data (the seed data once T2 is merged) in both locales, the filters work, the audit
drawer shows an entry, the render smoke tests pass (including the panel order, the changed mark, the replanned filter, the hour banner, the
headline, the font names, the lane and district links, the consignment note, the floor lanes, the barcode, the compiler view, the box size, the bulletin sheet, the Decide link, the changed boxes and the note's times: `ujian` 32b to 32u; and every page in both locales with no stored value printed as
stored: `ujian` 33), and Lighthouse-style basics hold (no console errors, images and map load).

Out of scope: writing to orders (engine), chat logic, pack rendering, compiler.

Files you own: `components/**`, `lib/utils.ts`, `components.json`, the shadcn/ui entries in `package.json` and the lockfile,
`locales/*/desk.json`, `app/**` except `app/stage/**` (P), `app/rider/**` (H), `app/page.tsx` and `app/(landing)/**` (L),
`components/chat/voice-*.tsx` (V), `components/call/**`, `app/call/**` and `app/api/call/**` (C), `app/try/**` and `app/api/public/**` (Q), `app/api/chat/**` (T5), `app/api/compile/**` and `app/api/playbooks/**` (T6), `app/api/replay/**` (T7), `app/seller/[id]/pack/**` and `app/api/seller/[id]/pack.md/**` (T8); `src/desk/**` except `src/desk/pack.ts` (T8); `tests/desk/**`; locale files (add keys only). Do not touch anything else, in particular `package.json`, the lockfile and other cards' folders.
Test files that must exist when you finish (`npm test` lists them): `tests/desk/ops.test.ts`, `tests/desk/floor.test.ts`, `tests/desk/seller.test.ts`, `tests/desk/chat-view.test.ts`.
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
