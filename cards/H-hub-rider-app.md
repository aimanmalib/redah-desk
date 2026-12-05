# H: hub rider app (Codex CLI on the director's laptop, after T3, T4 round 2 and T5 are merged, 40 minutes)

Goal: the decision reaches the person who carries the parcel. A rider opens a phone screen for a district's run and sees, for each
parcel, what to do and why. On the presenter stage it is the third actor, beside the desk and the buyer.

Read `PRD.md` sections 5 to 7 and 10, `DESIGN.md` (Layout, Components, Motion).

Deliver:
1. `/rider/[district]`: a phone-first screen (390 px, and it holds at 320 px, the width of the stage's phone): the district, its
   level chip and the data-mode label; three counts (deliver, hold at hub, redirect); then one row per parcel heading there
   today, ordered hold first, then redirect, then deliver: order id, the instruction as a plate (the words in Barlow Condensed
   800 at 27 px, in capitals, on a block with a 2 px ink border: "Deliver" on paper, "Hold at hub" and "Wait: buyer asked" on
   ink with paper letters, "Take to pickup point, <its district>" on yellow; the point's full name goes in the open card's street line), the reason in one line, the evidence chip (gauge, relief
   centre or bulletin) with its reading time, and the buyer's latest answer in one line of secondary ink ("No answer yet", or
   the reply's class in plain words, for example "Buyer moved to SK Parit Mahang"). A row whose instruction or buyer answer
   changed since the page opened is marked `rider.changed`: its plate turns vermilion with ink letters until the next reload
   (`DESIGN.md`: vermilion is what happened to the followed parcel), so every reply shows on the rider's phone. `?order=<id>`
   puts that parcel first as an open card (its id in mono at 24 px, the street, its plate) with the other rows under it, so
   the stage keeps one parcel in view; that card stays also when the order has left the run because a person must decide
   (`escalated`: `riderRun` adds it through T2's `orderById`), with the plate "Hold at hub" and the reason `rider.reason.person`
   ("Pegawai yang memutuskan" / "A person decides"), because beat 5 of the stage shows exactly that order after its second unclear reply. Read-only: riders never change a decision here.
2. `src/rider/run.ts`: `riderRun(db, district)` built from T2's `affectedOrders(db, [district])`, T3's `latestProposals(db)` and, for
   the buyer's latest answer, T5's `threadFor(db, orderId)`,
   mapping each action to the rider instruction; the page re-reads every `refresh_seconds` (`config/desk.json`).
3. `/rider`: a list of districts with parcels today, each linking to its run, so the stage and the presenter can pick one.
4. Text in `locales/ms/rider.json` and `locales/en/rider.json`; the instruction words are short and plain.
5. `embed=1` hides the header like every other page (T4's framed mode).
6. `config/rider.json` with `{ "stage_phone": true }`: the presenter stage shows the rider's phone only while this file exists
   (card P, `riderAvailable`), so merging this card brings the phone onto the stage, and a day that drops this card leaves a
   two-device stage with nothing to edit.
7. Visual check: first fill this worktree's database, which starts empty (`.data/` is not in git): `npm run demo-reset`, or before card T6b is merged `npm run seed && npm run poll`; then start the app on port 3105 (`timeout 300 npx next dev -p 3105`, which stops itself after five minutes because a
   later sandboxed command cannot kill it by id; if the port is busy, print `PORT BUSY 3105` and stop), take
   `npx playwright screenshot --device='iPhone 13' --full-page 'http://127.0.0.1:3105/rider/Kuala%20Selangor?embed=1' shots/rider.png`,
   open it with your image viewer and fix anything cut off, overlapping or wider than the screen. Never run
   `npx playwright install`.

Done when: `npm run gate -- H` prints `GREEN`; `/rider/Kuala Selangor` shows the held and redirected parcels with reasons; after a
buyer reply to an order there (typed, or the sample voice note of card V), its row changes within one refresh, also when the
instruction stays the same (practice: an accepted move changed nothing on the staff phone).

Out of scope: proof of delivery, maps, rider accounts.

Files you own: `app/rider/**`, `src/rider/**`, `locales/*/rider.json`, `config/rider.json`, `tests/rider/**`, `decisions/H.md`.
Test files that must exist when you finish (`npm test` lists them): `tests/rider/run.test.ts` (action to instruction mapping, order
of rows, a district with no parcels, and `?order=` of an escalated order kept as the open card with "Hold at hub").
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
