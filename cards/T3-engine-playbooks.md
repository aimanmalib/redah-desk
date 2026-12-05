# T3: engine, guard, playbooks, audit (local lane, after T0, 10:20 to 11:20)

Goal: active disruption records and open orders become guarded actions with a full audit trail.

Read `PRD.md` sections 6 and 7, `src/lib/types.ts`, `src/lib/clock.ts` and `config/actions.json`, `config/promise.json`,
`config/playbooks.json`. Tests first from `ujian-tingkah-laku.md` sections "Engine" and "Playbooks".
Until T1 and T2 are merged, use in-memory fakes with exactly the export names their cards give (`src/orders/queries.ts`:
`affectedOrders`, `orderById`, `updateOrder`, `orderWithAudit`; `src/signals/store.ts`: `activeRecordsByDistrict`; all take `db`
first).

Deliver:
1. `src/playbooks/types.ts`: re-export the playbook contract (`meta`, `propose(order, records, context)`) and the proposal type from
   `src/lib/types.ts`, and load the action enum from `config/actions.json`.
2. `src/playbooks/registry.ts`: load enabled playbooks from the config; enable and disable a version; reject two enabled playbooks
   that claim the same type unless priorities differ; export `getPlaybook(id)` (one playbook module by id, enabled or not: T6b's
   acceptance tests load the compiled playbook with it).
3. `src/playbooks/flood.ts` and `src/playbooks/storm.ts` as specified, each with `meta.citations` and descriptions in both
   languages. Do not write `road-closure`; the compiler writes it live on the day (T6).
4. `src/engine/guard.ts`: every rule in `PRD.md` section 6 step 3; returns `{ok}` or `{ok:false, reason, fallback:"escalate"}`.
5. `src/engine/promise.ts`: the promise date rule with the cap.
6. `src/engine/audit.ts`: one entry per applied action with the fields listed in the PRD.
7. `src/engine/loop.ts`: the loop with idempotency (same order, same records, same playbook version and same latest buyer reply: no
   second action; a new reply is a new input), every outbound message a proposal asks for stored as a `messages` row (direction out,
   template id, locale, order id, time; `PRD.md` section 8) through a `messenger` whose default writes that row, so nothing needs
   wiring after the merge (tests pass a recording fake), including `confirm_redirect` when `runLoop` applies a redirect from a stored
   reply (`ujian` 20b, 20d; never from `decideOrder`, whose caller T5 sends the confirmation, so the buyer never gets it twice); the release of `PRD.md` section 6 step 2; escalation queue writes. Export `runLoop(db)` returning `{ replanned, promiseMoved, escalated }` and
   `decideOrder(db, orderId)` (one order through the same playbooks, guard and audit): T5 calls it after each classified reply and T6's
   approval calls it for the affected orders; neither may edit `src/engine/**`. Both take an optional last argument `{ playbooks, messenger }`:
   `playbooks` replaces the registry's enabled set, so tests and T6b's acceptance tests run a disabled compiled playbook. The engine builds the playbook `context` from the
   database (latest reply from the messages table, last question time, pickup point; `PRD.md` section 7). For the desk (T4 reads
   them after the merge) also export `latestProposals(db)` (the latest proposal, action and level per order, with the `rowid` of
   the order's latest audit entry so the desk can mark changed rows, `PRD.md` section 10), `openEscalations(db)`
   and `listPlaybooks()` (registry entries with their meta).
8. `npm run poll` extended: after T1's signal step, run the loop. `scripts/engine.ts` (`npm run engine -- loop` or
   `-- decide <orderId> [<orderId> ...]`, several ids in one process, printing the counts and the ids it replanned as JSON) and `src/engine/child.ts` exporting `engineInChild(args)`, which routes use
   instead of importing playbooks: a built Next server cannot import a playbook written after the build (`PRD.md` section 11).

Done when: tests cover every playbook branch (including the `warning` first step: hold with status `awaiting_buyer` and one question,
`ujian` 20c, and a reply at `danger` that waits for `warning` before the redirect, 20b, and the release, 20d), the guard rules (including 16b, nothing
into a district at `danger`), the promise cap, idempotency and a new reply after a hold (`ujian` 14b), and the conflicting-playbook rejection;
running the loop on a few orders in a test (fake order queries) with one `danger` record produces held orders, buyer questions and
audit entries, and a second run produces nothing new. After T2 merges, the director repeats this check on the seed orders and the
synthetic scenario's danger hour.

Out of scope: screens, real messages, replay.

Files you own: `src/engine/**`, `src/playbooks/**`, `tests/engine/**`, `tests/playbooks/**`, `config/playbooks.json`, `scripts/engine.ts`; the `npm run poll` wiring (item 8) is a separate small commit after T1 is merged, because T1 owns `scripts/poll.ts` until then. Do not touch anything else, in particular `package.json`, the lockfile and other cards' folders.
Test files that must exist when you finish (`npm test` lists them): `tests/playbooks/flood.test.ts`, `tests/playbooks/storm.test.ts`, `tests/playbooks/registry.test.ts`, `tests/engine/guard.test.ts`, `tests/engine/promise.test.ts`, `tests/engine/loop.test.ts`.
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
