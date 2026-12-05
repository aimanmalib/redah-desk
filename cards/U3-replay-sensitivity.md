# U3: the replay at half and at one and a half times the failure rates (upgrade card, one lane from `main`, 20 minutes)

This is an upgrade card, written on the day after the product ran end to end. It follows `AGENTS.md` like every card, with one
difference: the files it may edit in another card's module are named at the end, and nothing else of that module changes. The
demo path of `PRD.md` section 17 works exactly as before, and no existing test changes its expectation. This card file arrives
untracked in `cards/`: commit it as it is before anything else, and commit your work before any `npm run demo-reset` (the reset
restores the working tree and may remove files that are not committed).

Goal: the replay's result rests on courier failure rates that we assumed. One sentence under the replay summary says what is
left of the result when those rates are half as high, and when they are one and a half times as high, so a judge who doubts
the assumption reads the answer on the screen.

Read `PRD.md` section 12, `config/sim.json`, card T7 and the replay summary of `DESIGN.md` (Replay summary).

Deliver:
1. `config/sim.json`: add `sensitivity_factors` (`[0.5, 1.5]`).
2. `npm run replay -- --scenario <name> --sensitivity`: for each factor, run the policies `agent` and `deliver_anyway` with the
   three attempt failure probabilities of the courier model (danger, warning, otherwise) multiplied by the factor and capped at
   1, the same seed, and nothing else of the model changed. Write `replay/<scenario>-sensitivity.json`: one object per factor
   with `factor`, `agent_failed`, `deliver_anyway_failed` and `avoided` (the second minus the first). The run reads no wall
   clock (`setNow()`, as the runner does). Then run it once for `window-2026-11-17` and commit that file (when the scenario
   file `data/scenarios/window-2026-11-17.json` is missing, stop and end with a `blocked:` line: card T7 commits it);
   `demo-reset` leaves the files in `replay/`.
3. `/api/replay/sensitivity`: the array of that file for the scenario named in `config/sim.json` `scenario`, or an empty list
   when the file does not exist.
4. The replay summary panel on `/ops` prints one sentence in the column of its comparison boxes, under the line
   `ops.replay.no_human_line` (the boxes stand beside the plot, and framed the view ends with the plot and the boxes, so the
   sentence never runs under the plot), `ops.replay.sensitivity`, written exactly so: "At half the assumed failure rates: {low} failed attempts avoided. At one and a half times: {high}." / "Pada
   separuh kadar gagal andaian: {low} cubaan gagal dielakkan. Pada satu setengah kali: {high}." at 15 px in secondary ink,
   with the two numbers at weight 700. The numbers are printed as the file gives them, also when one is 0 or negative: the
   sentence never hides a result that does not favour Redah. Without the file, or with other factors than 0.5 and 1.5, nothing
   is drawn.
5. Visual check on port 3113 (`timeout 300 npx next dev -p 3113`; if the port is busy, print `PORT BUSY 3113` and stop): `npm
   run demo-reset`, then `npx playwright screenshot --viewport-size=1492,624
   'http://127.0.0.1:3113/ops?panel=replay&embed=1' shots/u3-replay.png`. Open it with your image viewer: the plot, the
   boxes and the new sentence all end inside the 624 px frame, and the plot stands where it stood before this card. If the
   sentence does not fit, shorten nothing: reduce the space between the boxes. Never run `npx playwright install`.

Done when: `npm run gate -- U3` prints `GREEN`; on a tiny scenario written inside the test the factors scale the three
probabilities and cap them at 1, two runs with the same seed give the same file, and `avoided` equals the difference;
`/api/replay/sensitivity` returns an empty list without the file; the panel prints the sentence in both locales.

Out of scope: the three policies' own files, `/api/replay/latest` (its shape stays), the landing page, the stage.

Files you own: `tests/replay/sensitivity.test.ts`, `app/api/replay/sensitivity/**`, `replay/window-2026-11-17-sensitivity.json`,
`decisions/U3.md`. Files of other cards you may edit, and only for the lines this card names: card T7's `src/replay/**`,
`scripts/replay.ts` and `config/sim.json` (add the key only) for items 1 and 2; the replay summary component under
`components/**` (card T4) for item 4; `locales/ms/desk.json` and `locales/en/desk.json` (add keys only). Do not touch
anything else, in particular `package.json`, the lockfile and other cards' folders.
Test files that must exist when you finish (`npm test` lists them): `tests/replay/sensitivity.test.ts`.
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
