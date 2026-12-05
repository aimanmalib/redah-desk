# T6b: compiler approval on the real engine (Codex CLI on the director's laptop, after T1, T2, T3 and T6 are merged, 30 minutes)

Goal: a compiled playbook is approved on the real engine, and every judging session starts from the same state.

Start in a fresh worktree from `main` once T1, T2, T3 and T6 are merged. Read card T6 (`cards/T6-playbook-compiler.md`), `PRD.md`
section 11, and `ujian-tingkah-laku.md` 25b and 43. Do not open a compiled `road-closure` file or a `playbook/*` branch.

Deliver:
1. The real `Replanner` from T6: `accept()` runs `npm run accept` with `NODE_ENV=test`; `setEnabled` goes through T3's registry;
   `replan(orderIds)` makes one `engineInChild(["decide", ...orderIds])` call and returns the counts and the replanned order ids.
   Tests call the engine directly instead of the child process.
2. `tests/acceptance/road-closure.test.ts`, written from `ujian-tingkah-laku.md` 25b (b1 to b5) only, as T6 item 8 says: load the
   playbook with T3's `getPlaybook("road-closure")` and pass it to `runLoop` or `decideOrder` in the `{ playbooks }` argument. It
   stays red until a compiled `road-closure` playbook exists.
3. T6 item 9: `scripts/demo-reset.ts` and `tests/demo/state.test.ts` (`ujian` 43).

Done when: a test approves a compiled playbook from the fake runner through the real engine (replanned counts and ids), and
`npm run demo-reset` prints `GREEN` with the counts.

Files you own: the same as T6: `src/compiler/**`, `tests/compiler/**`, `tests/acceptance/**`, `tests/demo/**`, `scripts/compile-playbook.ts`, `scripts/demo-reset.ts`, `app/api/compile/**`, `app/api/playbooks/**`. Do not touch anything else, in particular `package.json`, the lockfile and other cards' folders.
Test files that must exist when you finish (`npm test` lists them): `tests/compiler/approve.test.ts`, `tests/demo/state.test.ts`.
Also required, outside `npm test` (`npm run accept` runs it): `tests/acceptance/road-closure.test.ts`.
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
