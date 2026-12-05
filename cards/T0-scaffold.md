# T0: scaffold the repository (Codex CLI on the laptop, 20 minutes)

Goal: a repository that the parallel lanes (laptop or Codex Cloud) can start from without touching each other's files.

Read `PRD.md` sections 3, 5, 6, 7, 10 (the header paragraph), 13, 14, 15 and Appendix A, `AGENTS.md` and `DESIGN.md`.

Deliver:
1. Next.js App Router application in TypeScript strict, Tailwind, Vitest configured (`npm test` runs), ESLint (`npm run lint` runs).
   Generate it first, in the new empty repository, with `npx create-next-app@16.4.6 . --ts --tailwind --eslint --app --no-src-dir
   --use-npm --yes` (`app/` stays at the root; modules go in `src/`), then add the rest. The Codex sandbox mounts empty read-only
   `.agents/`, `.aws/` and `.codex/` folders in the repository, so create-next-app refuses this folder: run the same command in a
   new empty `/tmp/redah`, copy its files in with `tar -C /tmp/redah --exclude=.git --exclude=node_modules --exclude=.next -cf - . |
   tar -xf -`, then `npm install` (measured 4 Dec 2026; this counts as generating it here, and the read-only error about
   `~/.config/create-next-app-nodejs` after `Success!` is harmless). Right after it: write `.npmrc` with
   `save-exact=true` and pin the template's `^` versions to the versions it installed, keeping their major versions
   (`npm view typescript version` prints 7.x, which `typescript-eslint` does not support, so every gate would turn red), except
   `@types/node`, which goes to the latest 22.x (Vitest 5 needs `^22 || >=24`; measured 25 Nov). In `next.config.ts` add
   `agentRules: false` (otherwise `next dev` rewrites `AGENTS.md` when it detects a coding agent and dirties `git status`),
   `devIndicators: false` (the Next.js dev badge otherwise covers the bottom-left corner of every screen in dev mode, demo
   included; measured 28 Nov 2026),
   `serverExternalPackages: ["@openai/codex-sdk"]` (bundled into a route, the SDK cannot find its CLI binary: the desk's compile
   button answered 500 "Unable to locate Codex CLI binaries" in practice) and `allowedDevOrigins: ["127.0.0.1"]` (otherwise pages
   opened at 127.0.0.1 never hydrate and the locale toggle does nothing). T4 adds
   the shadcn/ui parts, tokens and fonts, so T0 stays short and every lane starts sooner.
2. `src/db/schema.sql` with tables for orders, signals, disruption_records, playbooks, proposals, audit_entries, messages (with the
   classifier output columns `intent`, `place`, `evacuation_centre`, `district`; `PRD.md` section 8, and for voice replies of card V
   `kind` (`text`, `voice` or `call`, default `text`; `call` = card C), `audio_path` and `transcript`), escalations,
   compile_runs (one row per `/api/compile` run: `id`, `playbook_id`, `record_type`, `status`, `started_at`, `finished_at`,
   `elapsed_ms` (wall clock: the demo clock is fixed), `tests_passed`, `tests_total`, `files_changed` (JSON), `error`, and after approval
   `replanned_order_ids` (JSON), `replanned_count`, `promise_moved_count`; T6 writes them, the desk and L read them), compile_events (one row per compile step:
   run id, sequence, elapsed milliseconds, kind, text, status; `PRD.md` section 11), with a `confirmed_by` column on disruption_records
   (null, or who confirmed a needs-review record); `src/db/index.ts` opening SQLite with `better-sqlite3` at `.data/redah.db` (`REDAH_DB_PATH` overrides it; the Vitest config sets
   it to `:memory:` so no test writes the dev database; build the path from `process.cwd()` with fixed segments, or `next build`
   warns that it traces the whole project once a route imports the database) and applying the schema, with `PRAGMA foreign_keys = OFF`
   (better-sqlite3 turns them on, and lanes that fake another lane's rows before the merge then fail on every insert; `REFERENCES`
   stay as documentation); a test (`tests/db.test.ts`) that opens an in-memory database and lists the tables.
3. `config/` files with every key from `PRD.md` section 13 and the default values written in the PRD (`config/pickup-points.json`
   from `data/ref/pickup-points.json`); `locales/ms/common.json` and `locales/en/common.json` with the header, navigation, status
   names, action names and the common empty, loading and error strings (copy from `teks/ui-bm-en.md`); `src/lib/i18n.ts` with a
   `t(key, locale)` helper that merges every `locales/<lang>/*.json` file (one pair per module, so lanes never edit the same file; it
   lists the folder with `fs` on the server through `path.join(process.cwd(), "locales", locale)`, never one import per file, so
   `next build` traces only that folder; the root layout passes the merged dictionary to a client provider; the default locale is `en` (the judges read English; Malay is one click away), the chosen locale lives
   in the `redah_locale` cookie, set by a server action and read inside `<Suspense>` because `cacheComponents` is on)
   and a test (`tests/i18n.test.ts`) that every key in `ms` exists in `en`.
4. `src/lib/model.ts`: an interface with `complete(schema, prompt)` and `classify(schema, text)`, an OpenAI implementation reading
   `OPENAI_API_KEY` and `config/models.json`, and a fake implementation selected by `REDAH_FAKE_MODEL=1` (tests, and the demo fallback when the
   network or the model fails): for a sample reply in `data/fixtures/replies/` (matched by trimmed text) it returns that file's
   entry in `replies/expected.json`, for the text of `bulletin-landslide.txt` or `bulletin-landslide-live.txt` it returns the
   matching `*.records.json`, and otherwise `unclear` (replies) or no records with `needs review: model unavailable` (bulletins).
   `src/lib/types.ts`: the shared contract that the parallel lanes build against: Order, OrderStatus, Signal, DisruptionRecord,
   DisruptionType, Level, Action, Proposal, AuditEntry, Message (with the classifier output and the voice columns), Escalation, CompileEvent (`PRD.md` section 11), CompileRun (the `compile_runs` columns), ReplaySummary (one policy's metrics, the keys in `PRD.md` section 12), HourEntry (one hour of the
   replay for the desk's hour chips, section 12), PlaybookMeta, RegistryEntry (one entry of `config/playbooks.json`, `PRD.md` section 7),
   PlaybookContext (`PRD.md` section 7: now, latest reply or null, last question time or null, pickup point or null, config) and
   Playbook (the `propose(order, records, context)` signature), with field names from `PRD.md` sections 3, 5, 6, 7 and Appendix A.
   `src/lib/clock.ts` (`PRD.md` section 6): `mode()` reads `config/clock.json` `mode` (default
   `recorded`) unless `REDAH_OFFLINE` is set (`1` recorded, `0` live); `now()` returns `demo_now` in recorded mode; `setNow()` serves
   tests and the replay; a test (`tests/clock.test.ts`) covering both modes and the override. Later cards import these files and never edit them.
5. `data/fixtures/` with every file and subfolder of the prepared data folder's `fixtures/` (recorded pages, `jps/`, the sample
   replies in `replies/` and the sample voice notes in `voice/`, byte for byte); `data/ref/` with every file from the prepared
   folder (postcode dataset, station registry, DOSM district population, district name table, state codes); `.env.example`; a
   `.gitattributes` with `* text=auto eol=lf` (Windows checkouts keep LF, so `prettier --check` passes) and
   `data/** -text linguist-vendored` (recorded pages stay byte-exact and do not count as code).
6. `dev` and `start` scripts with `-H 127.0.0.1` (the venue Wi-Fi is shared and `/api/compile` starts an agent). npm scripts `seed`,
   `poll`, `engine`, `replay`, `compile-playbook`, `accept` and `demo-reset` that each run a file
   (`tsx --env-file-if-exists=.env scripts/seed.ts`, and the same for `poll`, `engine`, `replay`, `compile-playbook` and
   `demo-reset`, so scripts see `OPENAI_API_KEY`; `accept` is `vitest run tests/acceptance`); write each script file as a stub that prints "not implemented" and
   exits 1, so later cards replace the file and never touch `package.json` (in practice an inline `echo` stub stayed in place after
   its card passed). Also `format` (Prettier), `test` as `vitest run --exclude "tests/acceptance/**"` (double quotes, escaped in
   `package.json`: cmd.exe on Windows passes single quotes through), and `verify` (lint, then
   `prettier --check .`, then `next typegen`, then `tsc --noEmit`, then test; without `next typegen` a fresh clone or worktree
   fails `tsc` with "Cannot find name 'PageProps'"). Finish the tooling config now so no later card edits it: `.prettierignore`
   (`.next`, `node_modules`, `data`, `replay`, `*.md`: the brought-in specs fail `prettier --check`), ESLint ignores `.next`, the Vitest config uses `reporters: ["verbose"]` (so `npm test` lists every test file) and `testTimeout: 30000` with `hookTimeout: 30000`
   (several lanes test on one laptop at once; the default 5 s failed a passing test under that load in practice) and does NOT exclude `tests/acceptance/**`
   (an excluded folder cannot be run even by name: `vitest run tests/acceptance` then finds no test files and exits 1),
   `tsconfig.json` excludes `tests/acceptance` (its imports exist only after a compile, and `tsc --noEmit` runs in `verify`), and
   `.gitignore` lists `next-env.d.ts`, `.data/` and `shots/` and keeps `.env.example` (`!.env.example`: the template ignores `.env*`). Install now every package
   the PRD needs (section 14, including `cheerio` and `tsx`), `vite` next to `vitest`, with exact versions, and
   `@openai/codex-sdk` at exactly `0.172.0` (the version this kit was measured with; a newer release has not been tested), and
   `@playwright/test` at exactly `1.65.1` as a dev dependency (the visual check of T4 and P; its browser is installed on the laptop
   before the day, so never run `npx playwright install`); `@fontsource/barlow`, `@fontsource/barlow-condensed` and
   `@fontsource-variable/jetbrains-mono` at exactly `5.3.0` as dependencies (T4 imports them in `app/layout.tsx`; the build then
   serves the fonts itself and no font file is brought to the hackathon); `qrcode` at exactly `1.5.4` as a dependency and
   `@types/qrcode` at exactly `1.5.6` as a dev dependency (card Q draws the QR code with it); later cards never edit
   `package.json` (except T4, for the shadcn/ui parts only).
7. `README.md` from `README-hackathon.md`, `DECISIONS.md` with D1 (stack), D2 (fixed action menu, money never automated) and one line saying that every card writes its
   own `decisions/<card>.md` (no merge conflicts),
   `PRD.md`, `AGENTS.md`, `DESIGN.md` and `ujian-tingkah-laku.md` copied to the root,
   `teks/ui-bm-en.md` copied to `teks/`, and the task cards copied into `cards/`. Later cards read all of these from the repository, including in Codex Cloud.
8. A header component (the mark from `DESIGN.md`) with the locale toggle and the data-mode label, each chip with its `title` sentence (`header.data_recorded.title`, `header.orders_synthetic.title`) (`PRD.md` section 10: `header.data_recorded` with
   `demo_now` in Malaysia time, or `header.data_live`, plus `header.orders_synthetic`, and `header.model_offline`
   when `REDAH_FAKE_MODEL=1`), rendered on
   `/ops`, `/seller/[id]` and `/chat/[orderId]` placeholder pages (plain markup; T4 styles it with the UI kit).
9. `npm run gate -- <card>` (`scripts/gate.mjs`; `<card>` is the id before the first dash of a file in `cards/`, so `T6` reads
   `T6-…` and never `T6b-…`): runs `npm run verify` with a 5-minute timeout and `npm run build`, checks that
   every file named on the card's "Test files that must exist" and "Also required" lines exists and that `git status --short` is empty, then prints
   `GREEN` or `RED:` followed by each failure in one plain sentence. It first checks that the installed packages match the lockfile:
   every package listed in both `package-lock.json` and `node_modules/.package-lock.json` has the same version, and every
   non-optional package of `package-lock.json` is installed (else one line: "packages changed on main: run npm ci, then the gate
   again"). Compare versions, never file times: a new `git worktree` checks out `package-lock.json` with the current time while its
   `node_modules` is a copy, and the optional packages for other platforms are never installed. The director does not read code and relies on it.

Done when: `npm run gate -- T0` prints `GREEN`, `npm run verify` is green and `npm test` lists `tests/db.test.ts`, `tests/i18n.test.ts` and `tests/clock.test.ts`, `git status --short` is empty, `npm run dev` serves the three placeholder pages in both locales, and `main`
is pushed. Do not implement any module logic; that belongs to T1 to T8.
Test files that must exist when you finish (`npm test` lists them): `tests/db.test.ts`, `tests/i18n.test.ts`, `tests/clock.test.ts`.
