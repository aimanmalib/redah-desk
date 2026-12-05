# T2: orders and scenarios (local lane, after T0, 10:20 to 11:20)

Goal: a realistic synthetic order book and replayable scenario files.

Read `PRD.md` sections 5 and 12, `src/lib/types.ts`, `src/lib/clock.ts` (seed dates are relative to `now()`) and `config/seed.json`.
Tests first from `ujian-tingkah-laku.md` section "Orders".

Deliver:
1. `src/orders/seed.ts` and `npm run seed`: generate orders deterministically from a seed value; addresses use real postcodes and
   cities from `data/ref/poskod-malaysia.json` and districts from `data/ref/stesen-jps-datagovmy-2024-02.json` (match city to
   district by name where possible, else pick a district of the same state); orders spread over districts by population from
   `data/ref/penduduk-daerah-dosm-2026.json` (apply `data/ref/padanan-daerah.json` first, then match the remaining DOSM district names to the registry by
   normalised name; an unmatched district keeps its share inside its state); buyer
   language split; promise dates; a few orders already `in_transit`. `npm run seed` first empties the book and everything a
   session added to it (orders, proposals, audit entries, messages, escalations) and then writes it again, so two runs give the
   same database (`ujian-tingkah-laku.md` 9b); without this a second judging session starts with the first one's replies.
2. `src/orders/queries.ts`, with exactly these exports so T3 can fake them before the merge, each taking the database handle first
   so tests pass an in-memory database: `affectedOrders(db, districts)` (orders not delivered, failed or escalated in those
   districts), `orderById(db, id)`, `updateOrder(db, id, changes)` (status, promise date, address, pickup point; it writes no audit
   entry, the engine does), `orderWithAudit(db, id)` (one order with its audit trail in time order).
3. `data/scenarios/synthetic-flood.json`: a hand-written 48-hour flood over Kelantan and Terengganu districts rising from watch to
   danger and receding, for use when the day is dry.
4. A short `data/scenarios/README.md` describing the file shape (T7 adds the recorded-window scenario).

Done when: `npm run seed` writes the configured number of orders with every order having a district and a state; two runs with the
same seed produce identical ids; a second run on a used database leaves no message, audit entry or escalation (9b); the
synthetic scenario loads and validates against the Zod schema.

Out of scope: the engine, the courier model (T7).

Files you own: `src/orders/**`, `tests/orders/**`, `scripts/seed.ts`, `data/scenarios/**` except `data/scenarios/window-*.json` (T7). Do not touch anything else, in particular `package.json`, the lockfile and other cards' folders.
Test files that must exist when you finish (`npm test` lists them): `tests/orders/seed.test.ts`, `tests/orders/queries.test.ts`.
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
