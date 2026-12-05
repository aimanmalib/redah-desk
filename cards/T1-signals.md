# T1: signals (local lane, after T0, 10:20 to 11:20)

Goal: public signals become disruption records in the database, from fixtures in tests and from the live sources in `npm run poll`.

Read `PRD.md` section 4 and section 13 (`config/sources.json`, `config/thresholds.json`), `src/lib/types.ts` and `src/lib/clock.ts`
(reading age and expiry are measured from `now()`). Write tests first from `ujian-tingkah-laku.md` section "Signals".

Deliver, all under `src/signals/`:
1. `jps.ts`: fetch one state table by code and parse rows into station readings (station id, name, district, state, basins,
   reading time, level, normal, alert, warning, danger). Missing thresholds become null. Reading times are `DD/MM/YYYY HH:MM`
   local time; convert to ISO with the Malaysia offset. Parse the HTML text with `cheerio` so fixtures work offline; the recorded
   pages are in `data/fixtures/jps/<hour>/jps-<STATE>.html`.
2. `met.ts`: fetch `config/sources.json` `met_warning_url` and `met_forecast_url` (keep trailing slashes) and parse the list;
   `valid_from` and `valid_to` carry no offset and are Malaysia time (+08:00). Read every numbered section of a text ("1) … 2) …";
   the live API sends them, the 17 November fixture does not; `met-warning-sections.json` does) and match names through
   `padanan-daerah.json` `registry_state` and `met_to_registry` first (`ujian` 7e). Store the raw response as fetched (Zod's
   parsed copy reorders keys).
3. `derive.ts`: readings and warnings to disruption records following `PRD.md` section 4 exactly; district takes the highest level;
   expiry and confidence from thresholds config; a note record when a warning names a district the registry does not know.
3b. `jkm.ts`: fetch `config/sources.json` `jkm_pps_url` and parse the statistics table (disaster type, state, district, centres,
   families, evacuees, capacity) from HTML text; derive records as `PRD.md` section 4 says (flood at `warning`, other types `other`,
   highest level wins per district, district names through `data/ref/padanan-daerah.json` and then by
   normalised name, unmatched district = desk note).
4. `normaliser.ts`: a bulletin (text, source, pasted_at) to zero or more records through `src/lib/model.ts` with a Zod schema;
   records under `bulletin_min_confidence`, without a district, or with a district the registry does not know are stored with
   `status: "needs_review"` and the reason; others `active`.
5. `store.ts`, with exactly these exports so T3 can fake them before the merge, each taking the database handle first:
   `saveSignal(db, signal)`, `upsertRecords(db, records)`, `expireRecords(db, now)` (past `expires_at`),
   `activeRecordsByDistrict(db, now)` (a map from district to its active records), `confirmRecord(db, recordId, actor)` (a
   needs-review record with a known district becomes active with `confirmed_by` = actor; one without a known district is refused;
   `ujian` 8e; T4's Confirm button calls it).
6. `scripts/poll.ts` wired to `npm run poll`: in recorded mode (`clock.mode()`) it reads the fixtures instead of the network: the newest
   `data/fixtures/jps/` hour folder at or before `now()` (folder names are UTC), `met-warning.json` and the JKM page.

Done when: polling the same fixtures twice adds no second record; tests pass offline for at least three state fixtures, the
numbered-section Met fixture (7e), the threshold edge cases (equal to warning, equal to danger,
missing danger), the JKM fixture (six flood districts, two other records), confidence by reading age, expiry, an unknown district note, a fake-model bulletin that yields one active and
one needs-review record, and a bulletin record without a district that is stored needs-review (`ujian` 8d); `npm run poll` (recorded mode, the default) prints the number of records created.

Out of scope: screens, orders, playbooks.

Files you own: `src/signals/**`, `tests/signals/**`, `scripts/poll.ts`. Do not touch anything else, in particular `package.json`, the lockfile and other cards' folders.
Also export `latestSignals(db, now)` from `store.ts` for the desk's signal panel (JPS readings at or above `alert`, active Met
warnings, JKM rows, each with its reading time; T4 reads it after the merge).
Test files that must exist when you finish (`npm test` lists them): `tests/signals/jps.test.ts`, `tests/signals/met.test.ts`, `tests/signals/derive.test.ts`, `tests/signals/jkm.test.ts`, `tests/signals/normaliser.test.ts`.
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
