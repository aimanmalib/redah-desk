# R: red team (local lane or Codex Cloud, after T5, T6 and T6b are merged, 60 minutes)

Goal: find what breaks the demo path before the judges do.

Try, as failing tests first and then small fixes in separate commits:
1. A bulletin that names no district (expected: a needs-review record or a desk note, never an action).
2. A buyer reply that gives two addresses, or an address in another state (expected: escalation with the thread).
3. A JPS page whose column order changed (expected: the parser reports a schema change and the poll keeps the last good records with
   lowered confidence).
4. A record whose expiry is already in the past (expected: ignored and logged).
5. Two enabled playbooks for the same type with the same priority (expected: registry refuses to load).
6. A compiler output that touches `src/engine/guard.ts` (expected: rejected by the runner guard).
7. 2,000 orders and 50 records (expected: the loop finishes under 2 seconds).
8. Switching the locale mid-thread (expected: the next message uses the buyer's locale, not the desk's).
9. The judge inputs in `ujian-tingkah-laku.md` 28b to 28f and 7c to 7d, typed the way a judge would on the chat screen and the
   bulletin box (expected: as listed there; nothing a judge types moves money or changes a playbook).

Deliver a short `RED-TEAM.md` listing what was tried, what failed, and the commit that fixed it.

Files you own: `RED-TEAM.md` and `tests/redteam/**`; each fix is its own small commit that touches only the module its failing test names. Do not touch anything else, in particular `package.json`, the lockfile and other cards' folders.
Test files that must exist when you finish (`npm test` lists them): one file per finding under `tests/redteam/`, named after the finding.
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
