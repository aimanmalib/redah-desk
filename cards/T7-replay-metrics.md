# T7: replay and metrics (local lane, after T1, T2 and T3 are merged, about 12:00 to 13:30)

Goal: numbers for the pitch, computed by the product.

Read `PRD.md` section 12 and `config/sim.json`. Tests first from `ujian-tingkah-laku.md` section "Replay".

Deliver:
0. `scripts/build-scenario.ts` (moved from T2 because it imports T1's derivation): from `data/fixtures/jps/` (one subfolder per
   hour, named by the UTC recording time `YYYY-MM-DDTHHMM`; a state page missing in one hour means "no new reading", not "normal")
   build `data/scenarios/window-2026-11-17.json` with a timeline of disruption records per hour using T1's derivation (import it;
   do not copy the rules). Add the other recorded sources the live desk reads at `demo_now`, also through T1's derivation: the JKM
   page (`data/fixtures/jkm-pps-2026-11-17.html`, active from its update time 13:10 for `pps_expiry_hours`) and the MetMalaysia
   warnings (`data/fixtures/met-warning.json`, active from `valid_from` to `valid_to`). From gauges alone, 15:14 has three districts
   that need action instead of the live desk's eight, so the replay and the hour chips would disagree with the last chip (`ujian` 40c).
1. `src/replay/courier.ts`: the courier model with a seeded random generator (deterministic runs).
2. `src/replay/runner.ts`: load a scenario, seed the orders, step hour by hour, run the chosen policy (`agent` uses the engine with
   the fake model for buyer replies as configured; `deliver_anyway`; `hold_all`), simulate attempts and buyer replies.
3. `src/replay/metrics.ts`: the metrics in the PRD, with attempts avoided versus each baseline.
4. `scripts/replay.ts` for `npm run replay -- --scenario <name> --policy <p>`, writing `replay/<scenario>-<policy>.json` and printing
   a table; a `--all` flag that runs the three policies and prints one comparison table; a `--hours` flag (no policy, no courier
   simulation) that writes `replay/<scenario>-hours.json` for the desk's hour chips (`PRD.md` section 12; one entry for each recorded hour up to `demo_now`, starting with the
   first hour in which an order needs action: the records active at that hour applied to the seeded book through the playbooks
   and the guard, in memory; districts with level, needs-action count and the evidence of the record that set the level (its
   source and reading time and, for a gauge, the station, the reading and the threshold it passed; for relief centres, the
   centres open and the evacuees; for a warning or a bulletin, its title or type and its end time), totals, each affected
   order's level, action and the
   status that action gives it, and the sources with an active record at that hour). After this card merges, run `--hours` and `--all`
   once on `window-2026-11-17` and commit the four files in `replay/` (`demo-reset` leaves them; nothing writes them at run time).
5. `/api/replay/hours` returning the entries of `replay/<scenario>-hours.json` for the scenario named in `config/sim.json`
   `scenario` (default `window-2026-11-17`), or an empty list when the file does not exist (the chips then stay hidden).
6. `/api/replay/latest` for the `/ops` summary panel (T4 owns the panel): it reads the three files
   `replay/<scenario>-<policy>.json` of that same scenario and returns an array with one object per policy found, carrying the
   metric names of `PRD.md` section 12; no file gives an empty array. The files are the only store (no database table). The runner sets the hour through `src/lib/clock.ts` `setNow()`; it never reads the wall clock.

Done when: the scenario builder turns three fixture hours into a timeline with at least one danger hour; a tiny hand-made scenario
in tests gives metrics that match hand-computed values; the synthetic scenario runs for the
three policies in under a minute; `/api/replay/latest` returns the three policies and the `/ops` panel shows them after a run.

Files you own: `src/replay/**`, `tests/replay/**`, `scripts/replay.ts`, `scripts/build-scenario.ts`, `data/scenarios/window-*.json`, `replay/**`, `app/api/replay/**`. Do not touch anything else, in particular `package.json`, the lockfile and other cards' folders.
Test files that must exist when you finish (`npm test` lists them): `tests/replay/build-scenario.test.ts`, `tests/replay/courier.test.ts`, `tests/replay/runner.test.ts`, `tests/replay/metrics.test.ts`, `tests/replay/hours.test.ts`.
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
