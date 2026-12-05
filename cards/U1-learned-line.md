# U1: the compile roll says what the desk learned (upgrade card, one lane from `main`, 20 minutes)

This is an upgrade card, written on the day after the product ran end to end. It follows `AGENTS.md` like every card, with one
difference: the files it may edit in another card's module are named at the end, and nothing else of that module changes. The
demo path of `PRD.md` section 17 works exactly as before, and no existing test changes its expectation except the one this card
names in item 2. This card file arrives
untracked in `cards/`: commit it as it is before anything else, and commit your work before any `npm run demo-reset` (the reset
restores the working tree and may remove files that are not committed).

Goal: after a person approves a compiled playbook, one line of the Compile run roll says, in numbers, that the desk now
handles one more kind of disruption on its own. The build direction asks "does it get better the more it runs?", and a judge
should read the answer on the screen at the moment of the approval.

Read `PRD.md` sections 7 and 11, `DESIGN.md` (Compiler view), cards T6 and T6b, and item 6 of card T4.

Deliver:
1. In `src/compiler/learned.ts`: `handledKinds` (give it the arguments the check below needs, such as the database handle)
   returns how many of the disruption types of `PRD.md` section 4 (`flood`, `road_closure`, `storm`, `other`) have an enabled
   playbook. Decide "has an enabled playbook" with the check the desk already uses to show or hide "Write a playbook" for a
   record type: find it, import it, and never write a second rule (when it is not exported, export it from the file it lives
   in, under `src/desk/**` or `components/**`, and say so in `decisions/U1.md`). It is evaluated before the enable only: the
   running server cannot import a playbook written after `next build` (`PRD.md` section 11), so the number after the approval
   is the number before plus one when the type of this run's disruption record had no enabled playbook, and the same number
   otherwise. The shipped registry gives 2 (`flood`, `storm`); approving the compiled `road-closure` gives 2 and 3.
2. On approval, right after the row that says the playbook was enabled and before the row that carries the replanned counts
   (the roll still ends with the counts, as `DESIGN.md` says), write one more `compile_events` row of the kind `learned` that
   carries the two numbers. Store them the way the counts row stores its numbers (data, never a finished sentence). When the
   two numbers are equal (a second version of a type the desk already handles), write no row. Compute and write the row inside
   its own `try` and `catch`: an error there writes no row and never changes the approval's result, its response or the
   replanning. The path of "Use the 15:00 run" goes through the same approval, so it writes the row too. `npm run demo-reset`
   already deletes the compile runs with their events; check that this row goes with them. An existing test that lists the
   approval's rows exactly (`ujian` 38b, 43) may gain this one row in its expected list: that is the only expectation this
   card changes, and `decisions/U1.md` names each such test. When the kinds of `CompileEvent` are a closed list in
   `src/lib/types.ts`, add the one member `learned` there and nothing else.
3. The Compile run roll prints that row on one line, like every step: the small label `ops.compile.kind.learned` ("Learned" /
   "Dipelajari") and the sentence `ops.compile.learned`, written exactly so: "Handles {after} kinds of disruption, up from
   {before}." / "Kendali {after} jenis gangguan, naik daripada {before}." The two numbers are set at weight 700; the line is
   ink like every roll line, never vermilion.
4. Visual check on port 3111 (`timeout 300 npx next dev -p 3111`; if the port is busy, print `PORT BUSY 3111` and stop): fill
   this worktree's database with `npm run demo-reset`, write an approved run of 35 steps into it with a short script in
   `shots/` (as item 9 of card T4 does), and take `npx playwright screenshot --viewport-size=540,616
   'http://127.0.0.1:3111/ops?only=compiler&embed=1' shots/u1-compiler.png`. In the shot the learned line stands on one line
   between the enabled line and the counts line, whole, the stamp covers no letter of it, and the playbooks stand where they
   stood before this card. Open the
   shot with your image viewer before you claim it. Never run `npx playwright install`.

Done when: `npm run gate -- U1` prints `GREEN`; with the fake runner an approval of `road-closure` writes the row with 2 and 3
before the counts row, a second approval of the same type writes none, and an error thrown inside the computation leaves the
approval's result unchanged; the roll prints the sentence in both locales; the shot shows it inside the 540 × 616 frame.

Out of scope: the engine, the guard, the acceptance tests, the Approve button, the stage, the landing page.

Files you own: `src/compiler/learned.ts`, `tests/compiler/learned.test.ts`, `tests/desk/learned.test.ts`, `decisions/U1.md`.
Files of other cards you may edit, and only for the lines this card names: the approval code in `src/compiler/**` (card T6)
for item 2; the export of the desk's check under `src/desk/**` or `components/**` (card T4, the export only) for item 1; the
roll component under `components/**` that prints `compile_events` rows (card T4) for item 3; `locales/ms/desk.json` and
`locales/en/desk.json` (add keys only); the one new row in the expected list of an existing test under `tests/compiler/**`,
`tests/demo/**` or `tests/desk/**`; one member in `src/lib/types.ts` as item 2 says. Do not touch anything else, in particular `package.json`,
the lockfile, `config/stage.json` and other cards' folders.
Test files that must exist when you finish (`npm test` lists them): `tests/compiler/learned.test.ts`, `tests/desk/learned.test.ts`.
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
