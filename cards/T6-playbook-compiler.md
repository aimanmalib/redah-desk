# T6: playbook compiler (Codex CLI on the director's laptop, right after T0 beside T3, 60 minutes; card T6b finishes it)

Goal: a bulletin about a disruption type with no playbook becomes a new playbook with tests, in a pull request, in minutes.

Read `PRD.md` section 11 and `config/compiler.json`. Tests first from `ujian-tingkah-laku.md` section "Compiler".

This card starts as soon as T0 is pushed, beside T3, so the first live compile runs before lunch; card T6b finishes the approval
once T1, T2, T3 and this card are merged. T1 to T3 are still being written, so this card imports nothing outside T0's files
(`src/lib/**`, `src/db/**`): item 1 reads the contract from `src/lib/types.ts`; `/api/compile` receives the record from the desk,
and the command line reads it from the `<name>.records.json` file next to the bulletin (the normaliser's expected output, written
by the team: `data/fixtures/bulletin-landslide.records.json`); approval goes through a `Replanner` interface (`accept()`,
`setEnabled(id, on)`, `replan(orderIds)`) with a fake in the tests and a real implementation that fails with "engine not merged
yet" until T6b replaces it. The disabled registry entry of item 5 is written straight into `config/playbooks.json` as one
`RegistryEntry` (`src/lib/types.ts`, `PRD.md` section 7). This card delivers items 1 to 7, the approval rules of item 8 and item
10; T6b delivers the real `Replanner`, the acceptance test of item 8 and item 9.

Deliver:
1. `src/compiler/prompt.ts`: builds the prompt from the playbook contract (`src/lib/types.ts`, which T3's `src/playbooks/types.ts` re-exports), the bulletin text, the
   disruption record, the test conventions, the list of read-only paths, and the desk's policy intent for the record type
   (`config/compiler.json` `policy_intents`; the desk shows it, editable, next to "Write a playbook"). Without the intent a live
   practice compile wrote a playbook that postponed everything and ignored the dates, which the acceptance tests would refuse.
   The prompt also says: do not open `tests/acceptance/` or `src/compiler/fake/` (the fake runner's known answer lives there).
   The test conventions tell the model to run only its own test file (`npx vitest run tests/playbooks/<id>.test.ts`) and never
   `npm test`, `npm run verify` or `npm run gate`: the compiler runs the full suite itself after the run. In practice with real
   Codex, `npm test` inside the Codex sandbox failed on a `tsx` IPC socket (`EPERM`) and the model spent up to two minutes on it;
   told to run its own file, the compile took 2.5 to 2.8 minutes in four runs instead of 3.2 to 4.4, inside the 2:50 demo slot.
2. `src/compiler/run.ts`: loads `@openai/codex-sdk` with `await import()` (a static import fails under `tsx` with
   ERR_PACKAGE_PATH_NOT_EXPORTED while Vitest passes, so only the live run would find out) and uses it (`new Codex()`, then
   `codex.startThread({ workingDirectory, sandboxMode: "workspace-write", approvalPolicy: "never" })` with the repository root as
   `workingDirectory` (without these `codex exec` may run read-only on a laptop; the practice box hid it), `thread.runStreamed(prompt)`,
   iterating its `events`) behind a `Runner` interface with a fake that emits the same events for tests; a `todo_list` becomes a row when it
   first appears (`item.started`) and later `item.updated` and `item.completed` events update that row (the SDK completes it only when the turn
   ends), a
   `command_execution` row is written when it starts and updated when it completes, each completed `file_change` becomes one row per file
   (one event can carry several) and each completed `agent_message` one row (`turn.failed` and `error` a failed row), and the compiler's own steps (file guard, `npm test` N/N, registry entry, branch) follow in the same table (`PRD.md`
   section 11, the desk's Compile run panel). Before an `agent_message`, a `todo_list` or a command line is stored, replace the
   absolute path of the working directory with nothing, so a path reads from the repository root, and turn a markdown link into its
   text; a `file_change` path is stored from the repository root too, and the conventions of `buildPrompt` tell the model to name
   files by their path from the repository root and to write no markdown links (`tests/compiler/events.test.ts` covers "Changed only
   [the playbook](/abs/path/src/playbooks/x.ts)"; in practice a real run printed a home folder path twice on the stage); after the run, executes `npm test`; on failure retries once
   with the failure output appended; writes the result (files changed, test summary, minutes) to the T0 `compile_runs` columns.
3. `src/compiler/pr.ts`: copy the generated files into a temporary `git worktree` and commit them there on a new branch
   `playbook/<id>-<n>`, where n is the next number no existing branch uses (the demo clock is fixed, so a time stamp repeats); the
   running checkout never switches branch and keeps the files, so the desk loads the playbook and approval only flips `enabled` in
   its registry; push and open a pull request with `gh` only when `config/compiler.json` `open_pr` is true; otherwise, or when `gh`
   is missing, print the diff. When `gh pr create` fails (not logged in, no network), keep the pushed branch, print the diff and
   record the step as passed with "pull request not opened": a pull request never fails a run.
4. `scripts/compile-playbook.ts` for `npm run compile-playbook -- --bulletin <file>`; `/api/compile` for the desk button, which starts the run in
   the background and returns a run id at once (the playbook list shows it as running, green or failed); `/api/compile/[runId]/events` (that run's `compile_events` rows in order) and `/api/compile/[runId]/code` (only
   `src/playbooks/<id>.ts` and `tests/playbooks/<id>.test.ts` of that run; any other path is refused) for the desk; `/api/playbooks/[id]` for
   enable and disable and an `/api/playbooks/approve` route, both through the `Replanner`: approve sets `enabled: true` in the
   registry and runs T3's `decideOrder` for each affected order (never editing `src/engine/**`), and returns how many it replanned and how many promise dates moved (the
   desk shows both) with the replanned order ids, which it also stores on the run; `src/compiler/approvals.ts` exports `latestApproval(db)` (run id,
   playbook id, replanned order ids, counts) so the desk's `?replanned=1` works after a reload; it writes the acceptance results (b1 to b5 by
   their plain names), the enable and the counts as `compile_events` rows.
5. A guard in the runner that rejects any model change outside `src/playbooks/<new-id>.ts` and `tests/playbooks/<new-id>.test.ts`;
   the compiler's code (never the model) then writes the registry entry (`enabled: false`) and `decisions/<new-id>.md`.

6. Changed files are measured against the working tree taken just before the run (paths and content hashes, so earlier edits do
   not count; minutes with `performance.now()`, since the demo clock is fixed), ignoring `node_modules`
   (a practice build compared against nothing and flagged the whole repository).
7. Tests never run `npm test` themselves: inject the test runner and fake it. In practice a compiler test that called
   `npm test` made Vitest start itself again and again until the run hung.
8. Approval runs `npm run accept` (with `NODE_ENV=test`) before it sets `enabled: true`, refuses when it is red or when no file in
   `tests/acceptance/` names the playbook id (they load it through the registry, never import it), and replans through T3's engine child process (`PRD.md` section 11). Write
   `tests/acceptance/road-closure.test.ts` in this lane from `ujian-tingkah-laku.md` 25b (b1 to b5: insert orders and records into an
   in-memory database, run the engine, read proposals, messages and audit entries; no normaliser, no model), in card T6b before
   the first `npm run accept`, and never inside the compiler run; it stays red until a compiled `road-closure` playbook exists, which is why it sits outside
   `npm test`. Load that playbook through the registry (`getPlaybook("road-closure")`), never a static import (`tsc` would fail). A generated playbook in practice passed its own test while ignoring the corridor and the dates.
9. `scripts/demo-reset.ts` for `npm run demo-reset`: remove compiled playbooks, their tests and registry entries, restore the files
   the compiler touched (`git checkout --` for tracked ones, delete new ones) so `git status --short` is empty, reseed (T2's seed empties the book first), delete the
   pasted bulletins with the records and notes they gave and the compile runs with their events, then poll offline. Every
   judging session starts from that state, and the script checks it on the real database (`.data/redah.db`, not an in-memory
   one): buyer replies, escalations, compiled playbooks and pasted bulletins must all be 0, otherwise it prints `RED`. It ends with the demo-state check, `ujian-tingkah-laku.md` 43
   (`tests/demo/state.test.ts`, inside `npm test`), and prints `GREEN` with the counts (districts at danger, orders needing action,
   the four lane counts asked / held / redirected / escalated, watch-tagged orders) or `RED` with what is missing.
10. "Use the 15:00 run": when a live compile fails or passes `compile_timeout_s`, the desk's button posts to `/api/compile/replay`,
   which loads the two files from the branch in `config/compiler.json` `rehearsal` (the 15:00 rehearsal run; the director writes
   its branch and pull request number there) into the running checkout, writes the disabled registry entry, and starts that run's
   `compile_events` with the row "Replayed from the 15:00 run, PR #N"; acceptance tests and approval stay live.

Done when: with the fake runner the whole path works in tests (new playbook file, test file, registry entry disabled, decision
entry, approval re-runs the loop); then, after this card is merged, the director (not this lane) does one live run with
`data/fixtures/bulletin-landslide.txt` on the day (type `road_closure`,
which has no playbook until then; expected behaviour in `PRD.md` section 7), with the minutes and the `npm run accept` result
recorded in `~/gate-log.txt` (RUNBOOK-SOLO §F; card W turns that log into `codex-log.md`, so this card never writes that file). The director does that first live run in a separate checkout as soon as this card is merged, with `open_pr: false` (the minutes, and the playbook Codex
wrote); never start a live run from inside your own Codex session: the Codex home is read-only there and the app server stops
with `EROFS` (in practice a lane tried twice, lost four minutes and reported `blocked:`). Your proof on this card is the
fake runner and the import check of item 2. The director also runs `npm run accept` on its files as soon as T6b is merged, so a red acceptance run leaves time to sharpen
`policy_intents` before 15:00, runs it again at 15:00 as the rehearsal with `open_pr: true` and keeps that PR,
then sets `open_pr` to false before judging (every session compiles again).

Fallback if the SDK misbehaves on the day: run the same prompt in the Codex CLI by hand, keep the PR flow, and note it in the writeup.

Files you own: `src/compiler/**`, `tests/compiler/**`, `tests/acceptance/**`, `tests/demo/**`, `scripts/compile-playbook.ts`, `scripts/demo-reset.ts`, `app/api/compile/**`, `app/api/playbooks/**`. Do not touch anything else, in particular `package.json`, the lockfile and other cards' folders.
Test files that must exist when you finish (`npm test` lists them): `tests/compiler/prompt.test.ts`, `tests/compiler/run.test.ts`, `tests/compiler/approve.test.ts`, `tests/compiler/events.test.ts`.
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
