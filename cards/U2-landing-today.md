# U2: the landing page opens with today (upgrade card, one lane from `main`, 25 minutes)

This is an upgrade card, written on the day after the product ran end to end. It follows `AGENTS.md` like every card, with one
difference: the files it may edit in another card's module are named at the end, and nothing else of that module changes. The
demo path of `PRD.md` section 17 works exactly as before, and no existing test changes its expectation. This card file arrives
untracked in `cards/`: commit it as it is before anything else, and commit your work before any `npm run demo-reset` (the reset
restores the working tree and may remove files that are not committed).

Goal: the first screen of `/` shows, read from the official page a few minutes ago, how many flood relief centres are open in
Malaysia today and how many people are in them. The desk below it stays the recorded window; this strip is the one place that
reads today, so a judge sees that the problem is happening now.

Read `PRD.md` sections 4 and 16, `DESIGN.md` (Landing, Never), card L, and T1's `src/signals/jkm.ts`.

Deliver:
1. `config/landing.json`: `today` with `enabled` (true), `cache_minutes` (15) and `timeout_ms` (6000). With `enabled` false
   the strip is not drawn at all; the director uses it as the switch when the strip misbehaves, so the file is read on each
   request (inside the strip's `<Suspense>` child, after `connection()`), never imported at build time.
2. `src/landing/today.ts`: `readToday(deps)` fetches `config/sources.json` `jkm_pps_url` with the configured user agent,
   whatever the data mode (the page, and only this strip, reads the live source while `mode()` is `recorded`), and parses it
   with T1's parser for the statistics table (import it; never copy a rule; when T1 exports no function that takes the page's
   text, end your last message with a `blocked:` line naming the file and the function). It returns the sum over the rows of
   the disaster type `Banjir`: centres open, districts (rows), people (evacuees), and the update time the page itself states,
   as T1 reads it for a record's expiry (`PRD.md` section 4; when T1 exports nothing that gives that time from the page's
   text, leave the line `landing.today.updated` out and end your last message with a `blocked:` line).
   It never takes a database handle and never writes anywhere. `deps` carries the fetch function and a monotonic timer
   (`performance.now()`), so tests inject both; the time shown is the page's own update time, never the laptop's clock. One
   result is kept in memory for `cache_minutes`, so the page is fetched at most once in that time however many visitors load
   `/`. A fetch that fails or passes `timeout_ms`, an answer that is not 200 and a page without the statistics table (its
   `BENCANA` column) all give `unreachable`, which is kept for one minute only; a statistics table without a flood row gives
   the three numbers as 0.
3. The strip on `/`, across the page directly under the hero (the strips of tape, the sentence, the buttons and the proof) and
   above the title `landing.live`: between two floor rules, at the left the condensed label `landing.today.title` ("Today" /
   "Hari ini") with the line `landing.today.updated` under it in mono ("JKM page, updated {time}" / "Halaman JKM, dikemas kini
   {time}", where `{time}` is the date and the time in Malaysia time, formatted as the header formats `demo_now`), then three numbers side by side at 40 px in condensed 800, each with its 15 px label: `landing.today.centres`
   ("flood relief centres open" / "pusat pemindahan banjir dibuka"), `landing.today.districts` ("districts" / "daerah") and
   `landing.today.people` ("people in them" / "orang di dalamnya"), and at the right the line `landing.today.source` at 13.5
   px in faint ink ("Read from the Social Welfare Department's public InfoBencana page." / "Dibaca dari halaman awam
   InfoBencana Jabatan Kebajikan Masyarakat."). On a phone the three numbers stay in one row and the two lines stack. Ink on
   the page's paper; no vermilion, no new colour, no icon, no card, no eyebrow. With all three numbers 0 the strip prints
   `landing.today.none` in the numbers' place ("No flood relief centre is open, as the page reads now." / "Tiada pusat
   pemindahan banjir dibuka, mengikut bacaan halaman itu sekarang."); with `unreachable` it prints `landing.today.unreachable`
   there ("The JKM page did not answer from this network." / "Halaman JKM tidak menjawab dari rangkaian ini."). The numbers
   count up like the other landing counts (`components/count-up.tsx`).
   Under the numbers, when the statistics table lists other disaster types than `Banjir`, one line
   `landing.today.others` at 15 px in secondary ink: "Other disasters on the page today, by districts: {list}." / "Bencana
   lain pada halaman itu hari ini, ikut daerah: {list}.", where `{list}` joins one item for each other type, the type's name
   and its number of districts ("fire 2, landslide 1"). The name comes from the locale for the types the page is known to
   print (`landing.today.type.kebakaran` "fire" / "kebakaran", `landing.today.type.tanah_runtuh` "landslide" / "tanah
   runtuh", `landing.today.type.ribut` "storm" / "ribut") and is otherwise the page's own word in lower case. `readToday`
   returns these as `others`, a list of the type and its districts. The table's last row, `JUMLAH`, is the page's total and
   never a type. Without another type the line is not drawn; when T1's rows do not keep the page's word for the type, leave
   the line out and end your last message with a `blocked:` line.
4. The strip is its own `<Suspense>` child with a wordless skeleton of its height (it reads after `await connection()`, as
   `AGENTS.md` says for runtime data), so the first paint of `/` never waits for the fetch, and a slow or failed fetch changes
   nothing else on the page. It reads on the server; this card adds no API route,
   so card Q's guard needs no change.
5. This card changes one sentence of card L's visual check: at 1,440 × 900 the first screen now shows the hero, the proof and
   this strip without scrolling, and the belt of the floor may start below the fold. Never shrink the hero or the proof to
   make room.
6. Visual check on port 3112 (`timeout 300 npx next dev -p 3112`; if the port is busy, print `PORT BUSY 3112` and stop), with
   the network on: `npx playwright screenshot --viewport-size=1440,900 http://127.0.0.1:3112/ shots/u2-landing.png` and the
   same with `--device="iPhone 13" --full-page` into `shots/u2-landing-iphone.png`. Open both with your image viewer: the strip
   shows three numbers or one of its two sentences, never an empty band, an error or a skeleton; the tape and the numbers are
   in Barlow Condensed; nothing overlaps the proof. Never run `npx playwright install`.

Done when: `npm run gate -- U2` prints `GREEN`; with the recorded page `data/fixtures/jkm-pps-2026-11-17.html` injected as the
fetched text `readToday` gives 6 districts, 18 centres and 2,245 people (the page prints 1,112 with a comma); a rejected
fetch, a 500 answer and a page without the statistics table each give `unreachable`; two reads inside `cache_minutes` fetch
once; the recorded page gives exactly two other types, `Tanah Runtuh` with 1 district and `Kebakaran` with 1, and no entry
for `JUMLAH`; `/` renders the strip in both locales.

Out of scope: the JPS gauges and the MetMalaysia warnings (the desk shows them), the desk's own data, any write to the database.

Files you own: `src/landing/today.ts`, `config/landing.json`, `tests/landing/today.test.ts`, `decisions/U2.md`. Files of other
cards you may edit, and only for the lines this card names: card L's `app/page.tsx`, `app/(landing)/**` and `src/landing/**`
for the strip, `locales/ms/landing.json` and `locales/en/landing.json` (add keys only). Do not touch anything else, in
particular `package.json`, the lockfile, `src/signals/**` and other cards' folders.
Test files that must exist when you finish (`npm test` lists them): `tests/landing/today.test.ts`.
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
