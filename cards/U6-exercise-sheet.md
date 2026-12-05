# U6: the replay as a tabletop exercise sheet (upgrade card, one lane from `main`, 25 minutes)

This is an upgrade card, written on the day after the product ran end to end. It follows `AGENTS.md` like every card. It adds
new files only, apart from the two exports named at the end. The demo path of `PRD.md` section 17 works exactly as before, and
no existing test changes its expectation. This card file arrives untracked in `cards/`: commit it as it is before anything else.

Goal: disaster agencies rehearse before a monsoon with a tabletop exercise (a scenario walked through in discussion), then a
field exercise. A delivery desk can rehearse the same way: one page turns the recorded flood window into a tabletop exercise
sheet, where each change in the official signals is an inject and under it stands what the desk would do, and nothing is
applied to a parcel. It is the hours file of card T7 read as an exercise, with nothing new computed about parcels.

Read `PRD.md` sections 4 and 12, card T7 (items 4 and 5), `HourEntry` in `src/lib/types.ts`, and `DESIGN.md` (Layout, Type,
the disrupted-districts list in an hour view, the till roll of the Compile run, Never).

Deliver:
1. `src/exercise/sheet.ts`: `buildSheet(hours)` takes the entries of the hours file (`HourEntry[]`) and returns, with no
   database and no clock, the steps of the exercise. Read the file through the function card T7 wrote for `/api/replay/hours`
   (import it; when it is not exported, export it from the file it lives in, under `src/replay/**` or `app/api/replay/**`,
   and say so in `decisions/U6.md`; never read the JSON file with a second parser). Only districts at `warning` or `danger`
   count, as on the desk's district list; `watch` districts are left out everywhere on this page. A step is an hour whose
   inject is not empty: the first hour of the file, and every later hour in which a district appears, leaves, or changes
   its level. Each step carries its time; its inject, one item for each such district with its level and the evidence of the
   record that set it, as the entry carries it; the desk's response at that hour, that is the count of affected orders by the
   status their action gives them (asked, held, redirected, person); and the change of the needs-action total since the step
   before. Hours without a change between two steps become one quiet line that names the first and the last of them. The
   summary holds the last hour's number of districts and its needs-action total, and how many of those districts have their
   level set by each source (gauges, relief centres, weather warnings; a district whose record comes from a pasted bulletin is
   in none of the three).
2. `/exercise`: the tape headline `exercise.title` ("Tabletop exercise: <b>{date}.</b>" / "Latihan meja: <b>{date}.</b>", where
   `{date}` is the day of the recorded window as the header prints it; T4's `tape.tsx`, never redrawn), then the lead
   `exercise.lead` at 16 px, written exactly so: "The recorded flood, replayed as a tabletop exercise. Each change in the
   official signals is an inject; under it, what the desk would do. Nothing on this page is applied to a parcel." / "Banjir
   yang dirakam, dimainkan semula sebagai latihan meja. Setiap perubahan isyarat rasmi ialah satu input; di bawahnya, tindakan
   meja. Tiada apa pada halaman ini dilaksanakan ke atas bungkusan." Then one block for each step in the grammar of the till
   roll, rows split by floor rules: the time in mono; under the condensed label `exercise.inject` ("Inject" / "Input") one row
   for each district of the inject, with the district, its level as a word, and its evidence in the words the desk's
   district list uses in an hour view (`DESIGN.md`: the source and its reading time, the reading, then the place or the
   people), here with the two parts on one line. Reuse the desk's own formatter when card T4 has one that can be exported
   (the export only); when the wording is written inside a component, build the line from the same locale keys
   (`ops.board.evidence.jps`, `ops.board.evidence.jkm`, `ops.board.evidence.evacuees` and the level words), add no new
   evidence wording, and say so in `decisions/U6.md`. A district that left the list prints `exercise.cleared` ("no longer at
   warning" / "tidak lagi pada paras amaran") in the evidence's place. Under the label `exercise.response` ("Desk response" /
   "Tindakan meja") the four counts with the short lane names the desk uses, and one line for the total: on the first step
   `exercise.total` ("{n} parcels need action" / "{n} bungkusan perlu tindakan"), on a later step `exercise.delta_up` ("{n}
   more parcels need action" / "{n} lagi bungkusan perlu tindakan") when the total grew, `exercise.delta_down` ("{n} fewer
   parcels need action" / "kurang {n} bungkusan perlu tindakan") when it fell, and no line when it stayed. A quiet line
   prints `exercise.quiet` ("No change from {from} to {to}." / "Tiada perubahan dari {from} hingga {to}.") in faint ink. Then,
   between two floor rules, the summary under `exercise.after` ("After the exercise" / "Selepas latihan"): two numbers at 40
   px in condensed 800, each with its 15 px label (`exercise.sum.districts` "districts at warning or danger" / "daerah pada
   paras amaran atau bahaya", `exercise.sum.parcels` "parcels need action" / "bungkusan perlu tindakan"), and the line
   `exercise.by_source` ("Level set by: river gauges in {gauges} districts, relief centres in {centres}, weather warnings in
   {warnings}." / "Paras ditetapkan oleh: tolok sungai di {gauges} daerah, pusat pemindahan di {centres}, amaran cuaca di
   {warnings}."). Then three questions for the team under `exercise.discuss` ("To discuss" / "Untuk dibincangkan"), written
   exactly so: `exercise.q1` "Who answers the buyers who did not reply?" / "Siapa menjawab pembeli yang tidak membalas?";
   `exercise.q2` "Which hub holds these parcels, and for how many days?" / "Hab mana menyimpan bungkusan ini, dan berapa
   hari?"; `exercise.q3` "Which notice today had no playbook?" / "Notis mana hari ini tiada playbook?". Last, the line
   `exercise.sim` in faint ink: "Recorded official signals, synthetic orders. The desk's field exercise would be shadow mode on
   one hub: proposals shown, people decide." / "Isyarat rasmi yang dirakam, pesanan sintetik. Latihan lapangan meja ini ialah
   mod bayang di satu hab: cadangan dipaparkan, manusia memutuskan." Ink on the page's paper; below the tape no vermilion, no
   new colour, no icon, no card.
3. Without an hours file the page prints the headline and `exercise.none` ("No recorded window has been replayed yet." /
   "Belum ada tetingkap rakaman yang dimainkan semula."), never an error page. The hours file can appear after the app was
   built, so the page reads it on each request, after `await connection()` inside a `<Suspense>` child, never at build time.
4. Print: the page's own stylesheet, in its own files, hides the `header` element and the page's links under `@media print`
   and keeps each step's block whole on one sheet (`break-inside: avoid`), so the desk can hand the exercise out on paper.
5. Framed (`embed=1`): no header and no tape, like every framed page.
6. Visual check on port 3116 (`timeout 300 npx next dev -p 3116`; if the port is busy, print `PORT BUSY 3116` and stop): when
   `replay/window-2026-11-17-hours.json` is not in this worktree, write a sample hours file of five hours with two quiet
   hours for the shots only and delete it before you commit (`git status --short` must not list it). Take `npx playwright
   screenshot --viewport-size=1440,900 --full-page http://127.0.0.1:3116/exercise shots/u6-exercise.png` and the same with
   `--device="iPhone 13" --full-page` into `shots/u6-exercise-iphone.png`; then, with a short Playwright script in `shots/`,
   one shot with the cookie `redah_locale` set to `ms` (`shots/u6-exercise-ms.png`) and one with print media emulated
   (`shots/u6-exercise-print.png`). Open them with your image viewer: every step has its inject and its response, a quiet
   line stands between two steps, levels read as words, no stored value is printed as stored (no ISO time, no code word), the
   headline is in Barlow Condensed, the Malay shot holds no English sentence, the print shot has no header, and on the phone
   nothing runs off the right edge. Never run `npx playwright install`.

Done when: `npm run gate -- U6` prints `GREEN`; `buildSheet` on six hours written inside the test (a first hour, two quiet
hours, an hour with a new district, an hour where one district changes level and one leaves, and a `watch` district that
must not appear) gives the steps, the quiet line, the responses, the changes and the summary computed by hand; `/exercise`
renders with an hours file and without one, in both locales.

Out of scope: running a replay, the courier simulation, the hour chips of the desk, the stage, `config/stage.json`, any write
to the database.

Files you own: `app/exercise/**`, `src/exercise/**`, `locales/ms/exercise.json`, `locales/en/exercise.json`,
`tests/exercise/**`, `decisions/U6.md`. Files of other cards you may edit, and only for the line this card names: the export
of the hours reader under `src/replay/**` or `app/api/replay/**` (card T7, the export only); the export of the district
evidence formatter under `src/desk/**` or `components/**` (card T4, the export only, and only when it exists as a function).
Do not touch anything else, in particular `package.json`, the lockfile and other cards' folders.
Test files that must exist when you finish (`npm test` lists them): `tests/exercise/sheet.test.ts`.
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
