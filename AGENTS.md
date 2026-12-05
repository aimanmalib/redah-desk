# Redah: instructions for coding agents

Read `PRD.md` before any work; it is the specification. Your task card in `cards/` says which sections apply to you.

## What this repository is

A disruption desk for parcel delivery (see `PRD.md` section 1). Built from scratch on 5 December 2026 at the Sea x OpenAI Regional
Codex Hackathon Malaysia. One Next.js application with SQLite; all code written by Codex under the team's direction.

## Stack and commands

Node 22, Next.js App Router, TypeScript strict, SQLite via `better-sqlite3`, Tailwind, Vitest, Zod, the OpenAI SDK, `@openai/codex-sdk`,
`cheerio` (HTML tables), `tsx` (scripts), shadcn/ui parts in `components/ui`.
`npm run dev`, `npm test`, `npm run lint`, `npm run seed`, `npm run poll`, `npm run engine -- loop` or `-- decide <orderId>`, `npm run replay -- --scenario <name> --policy <p>`,
`npm run compile-playbook -- --bulletin <file>`, `npm run accept`, `npm run demo-reset`, `npm run build`, `npm run verify`,
`npm run gate -- <card>`.

## Working agreements

- Tests first: write the behaviour tests for your task from `ujian-tingkah-laku.md`, watch them fail, then make them pass.
- Tests run offline. Fixtures live in `data/fixtures/`. Model calls go through `src/lib/model.ts` which has a fake for tests.
- `src/lib/types.ts` is the shared contract and `src/lib/clock.ts` is the only source of "now" (`PRD.md` section 6). Import them;
  never redefine a shared type and never call `Date.now()` or `new Date()` for the current time outside `clock.ts`.
- `tests/acceptance/` is outside `npm test` (it fails until a compiled playbook exists); `npm run accept` runs it.
- When your card has parts that touch different files (for example three screens), you may use subagents for them; two agents
  never edit the same file.
- One task card, one branch: commit on the branch you were given (`git branch --show-current`); never create, switch or rebase a
  branch, push only when your card says so, and never open a pull request: the director merges each lane after its gate. In a practice run an agent made its
  own branch and the merge of the lane's branch carried none of its work.
- Policy lives only in `src/playbooks/`. The engine, the guard and the action menu are fixed; do not add actions.
- Money is never automated. Refund, cancel and compensate exist only as human resolutions of an escalation.
- Every value that could change (thresholds, days, probabilities, URLs, state codes, templates) lives in `config/` or `locales/`.
  Code reads; code does not store. A lane may ADD keys (never change or remove one) to its own module's config file: T1
  `sources.json` and `thresholds.json`, T2 `seed.json`, T3 `actions.json`, `promise.json` and `playbooks.json`, T5
  `templates.json`, T6 `compiler.json`, T7 `sim.json`; T0 writes them with the PRD section 13 defaults.
- Every string a user sees comes from your module's pair `locales/ms/<module>.json` and `locales/en/<module>.json` (shared strings in
  `common.json`, owned by T0), both filled in the same change; lanes never edit each other's locale files.
- Screens follow `DESIGN.md`: parts from `components/ui` (added by T4; never run `shadcn add` or install a UI package later, build
  what is missing from those parts), colours only from the theme tokens, lucide icons for controls only. Compare with the two layout sketches at the end of `DESIGN.md`.
- No scraping of Shopee or any marketplace. Public sources are fetched at the configured interval with the configured user agent.
- No secrets in the repository. `.env.example` lists the variables.
- Files under 400 lines, functions under 60 lines, no `any`, named exports.
- Record non-obvious choices in `decisions/<card>.md` (one file per card: what, why, how to undo); never append to
  `DECISIONS.md` or another card's file. In practice four lanes each appended a "D15" to one `DECISIONS.md` and 3 of 4 merges
  conflicted.
- Script output (seed, poll, replay, gate) is an English operator log, not screen text; only screens use the locale files.
- Screens never print a stored value as it is stored: no ISO timestamp or code word (`awaiting_buyer`, `warning`) where a person
  reads, and an id only where `DESIGN.md` prints one (an order id, a playbook id); times, names and words come formatted or from
  the locale files, as `DESIGN.md` shows them. A
  practice build from scratch printed ISO times, court ids and an English level word on its Malay desk (`ujian` 33).
- If the specification is silent, choose the simplest option that keeps the demo path (`PRD.md` section 17) working, and say so in
  your last message.
- Do not stop while any line of your card or the definition of done is unmet: fix, re-run `npm run verify`, repeat. Stop only when
  the same error blocks you twice, and say exactly what blocks you. When the fix belongs in a file another card owns, do not
  edit it: end your last message with one line that starts with `blocked:` and names the check, the file and what you saw. In a
  practice build the stage card found a desk bug, described it in a paragraph, and its gate still passed.
- A compile run that the product starts (the prompt asks you to write a playbook for a bulletin) is not a card: run only that
  playbook's own test file (`npx vitest run tests/playbooks/<id>.test.ts`) and never `npm test`, `npm run verify` or `npm run gate`;
  the compiler runs the full suite itself. In a practice build the compile ran the gate and `verify` inside the Codex sandbox, both
  failed (`EPERM`), and it took 5.5 minutes instead of about 2.5.
- Claim a check only after you ran it in this session. If `npm run verify` is red, nothing that depends on tests is done.
- Pin exact dependency versions (no `latest`, no `^`). Only T0 installs packages, plus T4 for the shadcn/ui parts; other cards never edit `package.json`.
- Commit last: `git status --short` is empty when you finish.
- Only T0 edits lint, Prettier, TypeScript and Next config files. If they block you, say so instead of changing them.
- Write normally formatted code, one statement per line. `npm run verify` runs `prettier --check`.

## Recurring failures

- A green gate does not finish a card: if a line of your card stays unmet because another card's module lacks an export you need,
  say so in one `blocked:` line that names the file and the function, and do not replace the read with a partial one (in practice
  a desk showed counts that did not match its own database under a green gate).
- A lane that starts `next dev` for its visual check holds 1.3 to 1.75 GB until its `timeout 300` ends: take the shots, then stop
  it by id (`kill` the pid that `ss -ltnp | grep ':310N '` prints) instead of waiting out the timeout; when a later sandboxed command cannot see that pid, the
  `timeout 300` ends it. Five lanes doing this at once
  filled the laptop's memory in practice.
- `next lint` no longer exists in current Next.js. The lint script is `eslint .` with a flat `eslint.config.mjs` from
  `eslint-config-next`.
- A folder in the Vitest config `exclude` cannot be run even by name: `vitest run tests/acceptance` then prints "No test files
  found" and exits 1, so approval would refuse forever. `npm test` excludes `tests/acceptance/**` on its command line instead, in double quotes (cmd.exe on Windows passes single quotes through).
- Vitest needs `vite` as an explicit devDependency; without it `npm test` fails with ERR_MODULE_NOT_FOUND `vite/module-runner`.
  Run `npm test` right after installing.
- Agents sometimes compress a whole module or test onto one line and still report success. `prettier --check` in `verify`
  catches it; run `npx prettier --write .` before you commit.
- Next.js 16: page props `params` and `searchParams` are Promises (`const { id } = await params`). Without it `next build` fails
  on `PageProps` while every test stays green.
- Large single writes can come out truncated (`Unexpected eof` at build). Write in small edits; `tsc --noEmit` in `verify` catches it.
- Sharing one `node_modules` between worktrees through a symlink breaks ESLint (`@rushstack/eslint-patch`). Each worktree gets its
  own install.
- `next build` and `next dev` rewrite `next-env.d.ts` differently, so `git status` is never clean if it is committed. Keep it in
  `.gitignore`.
- The first `next build` may edit `tsconfig.json` (Next adds its own settings), which left T0 uncommitted twice in a practice
  run. T0 runs `npm run build` once before its last commit and commits whatever it changed (with Next 16.4.6 often nothing).
- Commands a route starts inherit `NODE_ENV=production` from `next start`; run `npm test` and `npm run accept` from a route with
  `NODE_ENV=test` (in practice a compile from the desk failed with 422 only on the built app).
- Scripts load `@openai/codex-sdk` with `await import()`: a static import fails under `tsx` (ERR_PACKAGE_PATH_NOT_EXPORTED) while
  Vitest passes.
- A server action never fetches the app's own API route (there is no absolute URL at build time); it calls the function the
  route calls.
- `scripts/*.ts` run through `tsx` as CommonJS (the template has no `"type": "module"`): top-level `await` fails with "Top-level
  await is currently not supported with the cjs output format". Wrap the work in `main().catch(...)`.
- Agents installed an old, deprecated Next.js release from memory. Take each version from `npm view <package> version` when you
  install a package, then pin it; keep the template's own packages at the versions it installed (`npm view typescript version`
  prints 7.x, which `typescript-eslint` does not support) and `@types/node` at 22.x (Vitest 5 needs `^22 || >=24`).
- The Next 16 template turns on `cacheComponents`: a page that reads `params`, `searchParams` or the database does it inside a
  `<Suspense>` child, or `next build` fails with "uncached or runtime data during prerendering" (practice dry run, 25 Nov 2026).
- `next dev` rewrites `AGENTS.md` when it detects a coding agent unless `next.config.ts` has `agentRules: false` (T0 sets it), and
  a fresh clone or worktree needs `next typegen` before `tsc` (`verify` runs it).
- A test never asserts which value a config file the director changes on the day holds (order ids and districts in
  `config/stage.json`, `demo_now` in `config/clock.json`): not as a literal and not derived from seed data. It reads the file
  and checks only shape, behaviour and agreement (every chat path is `/chat/<id>`, the page renders it, and the beat's rider
  district and buyer persona are that order's: card P item 1). In practice the stage test
  pinned `b-0001`, and a rebuild derived "the first seeded order" instead; both turned `verify` red as soon as the ids were
  changed the way the runbook says (28 Nov 2026).

## Repository layout

See `PRD.md` section 14. Put new code in the module your task card names. `src/lib/` belongs to T0; a helper your card needs
stays inside your own module.

## Definition of done

`npm test` and `npm run lint` are green; the behaviour tests of your card pass; the screens you touched render at 390 px width in
both locales (no browser is installed for tests: the director checks the device view after the merge); your last message follows the template below; no file over 400 lines; no network in tests.

## Last message template

```
What: one paragraph.
How tested: the test files and what they cover; any manual check; the pasted output of `npm run gate -- <card>`.
Decisions: entries added to decisions/<card>.md, or "none".
Open questions: anything the team must decide.
```
