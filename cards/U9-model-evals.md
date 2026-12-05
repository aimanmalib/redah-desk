# U9: checks on the desk's two model steps (upgrade card, one lane from `main`, 30 minutes)

This is an upgrade card, written on the day after the product ran end to end. It follows `AGENTS.md` like every card. It adds
new files and makes two small edits to existing files, both written out under Deliver 1. The demo path of `PRD.md` section 17
works exactly as before, and no existing test changes its expectation.
This card file arrives untracked in `cards/`: commit it as it is before anything else.

Goal: the desk asks a model for two things only: to read a pasted notice into records (`normaliseBulletin`) and to sort a
buyer's reply (`classifyReply`). Which model does that is one line of `config/models.json`. A script gives the same cases to
each candidate model through those two functions, so the prompts, the schemas and the time limit are the desk's own, and
writes the counts to one file. One page shows them. The cases are the sample replies and notices already in the repository,
and real MetMalaysia warnings taken from the dataset that the export script of card U8 builds.

Read `src/lib/model.ts`, `src/chat/classifier.ts`, `src/signals/normaliser.ts`, `data/fixtures/replies/README.md`,
`config/models.json`, `app/sources/page.tsx` (the pattern for a page that reads a file on each request) and `DESIGN.md`
(Layout, Type, Never).

Deliver:
1. Two edits that let a caller choose the model. Without the new argument both functions behave exactly as today.
   - `src/lib/model.ts`: export `function openAIModelFor(names: { normalise: string; classify: string }): Model`, declared
     above `openAIModel` and built on the existing `structured`. `openAIModel` becomes `openAIModelFor(models)`. `getModel()`
     does not change.
   - `src/chat/classifier.ts`: `classifyReply(text, destination, model?: Model)`, with `type Model` imported from
     `../lib/model`. The line `const model = getModel();` becomes `const chosen = model ?? getModel();`, and the two
     `model.classify(` calls below it become `chosen.classify(`. Nothing else in the function changes.
2. `config/evals.json` with exactly this content (let Prettier lay it out):
   `{ "candidates": ["gpt-5.4-mini", "gpt-5-mini"], "concurrency": 3, "reply_destination": { "district": "Klang", "state":
   "Selangor" }, "warnings": { "count": 20, "max_chars": 400, "titles": ["Thunderstorms Warning", "Continuous Rain
   Warning"], "dataset": "flood-signals-my" } }`.
   Below, `settings` is this whole file.
3. `src/evals/csv.ts`: `parseCsv(text)` returns one object per row, keyed by the header row. A field may be wrapped in double
   quotes; inside quotes a comma is text and two double quotes are one; rows end with `\n` or `\r\n`; an empty last line is
   not a row. Write it here: add no package.
4. `src/evals/cases.ts`, three loaders that read from disk when called:
   - `replyCases()`: every `.txt` file of `data/fixtures/replies/` with its entry of `expected.json` (21 as shipped).
   - `noticeCases()`: `bulletin-landslide` and `bulletin-landslide-live` of `data/fixtures/`, each with its `.records.json`.
     The name of a notice case is its `.txt` file name.
   - `warningCases(csvText, settings.warnings)`: the rows of the dataset's `amaran_cuaca.csv` (columns `issued`, `title_en`,
     `title_bm`, `valid_from`, `valid_to`, `heading_en`, `text_en`, `text_bm`) whose `title_en` is one of `titles` and whose
     `text_en` is not empty and at most `max_chars` characters; of rows with the same `text_en` only the first stays; sorted
     by `issued`, then `text_en`; then `count` of them, evenly spread: for `i` from 0 to `count` - 1 the row at index
     `Math.floor(i * kept / count)`, or every kept row when there are fewer than `count`. A case carries `id` (`issued`, a
     space, `title_en`), `text` (`text_en`) and `pasted_at` (`issued` with `+08:00` appended: the column is Malaysia time).
5. `src/evals/run.ts`: `runModel(name, model, { replies, notices, warnings }, settings)` runs every case with at most
   `concurrency` calls in flight, times each call with `performance.now()`, and returns the object of Deliver 6 for that
   model. `warnings` may be an empty list.
   - A reply case calls `classifyReply(text, settings.reply_destination, model)`. It has no answer when the result carries
     `reason` "model unavailable". `intent` counts the cases whose `intent` equals the expected one. `relocated` is the
     number of cases whose expected intent is `relocated`; among those, `relief_centre` counts the answers whose intent is
     `relocated` and whose `evacuation_centre` equals the expected value, and `district` those whose intent is `relocated`
     and whose `district` equals the expected one (null equals null). `place` is free text and is never compared.
   - A notice case calls `normaliseBulletin({ text, source: "evals", pasted_at: now().toISOString() }, model)` with `now`
     of `src/lib/clock`. It has no answer when its only record has `review_reason` "needs review: model unavailable". It is
     `exact` when the set of type, state and district over the records whose `review_reason` is null equals the same set
     over the expected records, with the expected state passed through `stateName` of `src/signals/districts`.
   - A warning case calls `normaliseBulletin({ text, source: settings.warnings.dataset, pasted_at }, model)`, and has no
     answer by the same rule. Otherwise every record it returns is counted once, by its `review_reason`: null is `accepted`,
     a reason that starts with "Unknown district" is `unknown_district`, "Quote absent from bulletin" is `quote_absent`,
     "Confidence below bulletin threshold" is `low_confidence`, and "No district named" is `no_district`. A model that
     returns no record gives the desk's one note "No district named": answered, one record, `no_district`. Nothing is
     compared with a written answer: these are the desk's own checks on what the model returned.
   - A case with no answer counts toward none of `intent`, `relief_centre`, `district` or `exact`, and a reply or notice
     case with no answer is always a miss. (The desk turns a failed reply call into `unclear`; here that is never a right
     answer.) A call that throws counts as no answer, and the run goes on.
   - `median_ms` is the value at index `Math.floor(n / 2)` of the sorted times of the answered calls of a set, and
     `slowest_ms` the largest, both rounded to whole milliseconds, 0 when none answered.
   - `misses` lists every reply case that failed any of its counts and every notice case that is not `exact`, as `{ set,
     case, expected, got }` with `case` the file name and `expected` and `got` the compared fields as compact JSON text; a
     case with no answer has `got` "no answer". At most 30 for a model.
6. `scripts/eval-models.ts`. The team runs it after the merge as `npx tsx --env-file-if-exists=.env scripts/eval-models.ts`.
   Flags: `--models a,b` (default: `candidates`), `--warnings <path to amaran_cuaca.csv>` (without it the warnings set is
   not run) and `--out <path>` (default `data/evals.json`). When `REDAH_FAKE_MODEL` is `1` the script always runs the one
   candidate named `recorded answers` on `getModel()`, ignores `--models` and writes `"fake": true`, whether or not a key
   is set. Otherwise, without `OPENAI_API_KEY` it prints `OPENAI_API_KEY is not set` and exits 1; with it, each candidate
   runs as `openAIModelFor({ normalise: name, classify: name })`, one candidate after the other. It prints one line for
   each model and set, and writes exactly this shape (the numbers here are an example):
   `{ "ran_at": "2026-12-05T05:40:00.000Z", "fake": false, "timeout_ms": 15000, "configured": { "normalise":
   "gpt-5.4-mini", "classify": "gpt-5.4-mini" }, "sets": { "replies": 21, "notices": 2, "warnings": 20 }, "warnings": {
   "dataset": "flood-signals-my", "max_chars": 400 }, "models": [ { "model": "gpt-5.4-mini", "replies": { "cases": 21,
   "answered": 21, "intent": 21, "relocated": 7, "relief_centre": 7, "district": 6, "median_ms": 900, "slowest_ms": 2100 },
   "notices": { "cases": 2, "answered": 2, "exact": 2, "median_ms": 1900, "slowest_ms": 2000 }, "warnings": { "cases": 20,
   "answered": 20, "records": 96, "accepted": 90, "unknown_district": 4, "quote_absent": 1, "low_confidence": 0,
   "no_district": 1, "median_ms": 4100, "slowest_ms": 9000 }, "misses": [] } ] }`.
   `ran_at` is the real time (`new Date()`), not the demo clock; `timeout_ms` and `configured` are `config/models.json` as
   it was at the run, kept as a record; `sets.warnings` is 0 and each model's `warnings` holds zeros when the set was not
   run. Never commit `data/evals.json` from this lane: the team runs the script against the live model after the merge.
7. `/evals`, in the two languages (`locales/en/evals.json` and `locales/ms/evals.json`; every file in a locale folder is
   merged, and keys are flat and written in full, `"evals.title"`, as in `locales/en/feeds.json`). The page reads
   `data/evals.json` and `config/models.json` on each request, after `await connection()` inside a `<Suspense>` child, as
   `/sources` does, and imports neither. Framed (`embed=1`): no header and no tape. `src/evals/report.ts` holds
   `parseReport(text)` (lenient Zod, unknown keys ignored; null when the text is not JSON or holds no `models` list) and
   `reportRows(report, current)`, where `current` is `{ normalise, classify }` read from `config/models.json` on this
   request; `report.configured` is a record only and the page does not read it. For each model `reportRows` returns what
   its row prints: the three counts, the two times of each set in seconds with one decimal, the calls without an answer
   and all calls over the three sets, `warnings_run`, and `in_use` (its name equals `current.normalise` or
   `current.classify`). The page prints what they return.
   - Tape headline `evals.title` (T4's `tape.tsx`, never redrawn): "Model checks. <b>Measured on the desk's own
     prompts.</b>" / "Semakan model. <b>Diukur dengan prompt meja sendiri.</b>"
   - Lead `evals.lead` at 16 px: "The desk asks a model for two things only: to read a pasted notice, and to sort a buyer's
     reply. Each model below got the same cases through the desk's own prompts, with the desk's time limit of {seconds}
     seconds. The desk runs on {model}." / "Meja meminta dua perkara sahaja daripada model: membaca notis yang ditampal, dan
     mengelaskan balasan pembeli. Setiap model di bawah menerima kes yang sama melalui prompt meja sendiri, dengan had masa
     meja {seconds} saat. Meja berjalan atas {model}." `{seconds}` is the report's `timeout_ms` in seconds, or
     `model_timeout_ms` of `config/models.json` when there is no report; `{model}` is `current.normalise`, or the two names
     of `current` joined by " + " when they differ.
   - With no report (the file is absent or `parseReport` gives null) the page prints the tape, the lead and the line
     `evals.none` ("No run is recorded yet." / "Belum ada larian direkod."), never an error page.
   - When `fake` is true, the line `evals.fake` above the table: "These are recorded answers, not a model run." / "Ini
     jawapan rakaman, bukan larian model."
   - One table, a row for each model, figures in the mono face. Columns: `evals.col.model` ("Model" / "Model");
     `evals.col.replies` ("Buyer replies sorted right" / "Balasan pembeli dikelaskan betul"), the value `intent` of `cases`;
     `evals.col.notices` ("Notices read right" / "Notis dibaca betul"), `exact` of `cases`; `evals.col.warnings` ("Real
     warnings: records that passed the desk's check" / "Amaran sebenar: rekod yang lulus semakan meja"), `accepted` of
     `records`; `evals.col.unanswered` ("No answer (time limit or error)" / "Tiada jawapan (had masa atau ralat)"), the
     calls without an answer of all calls. A count is printed with `evals.of` ("{n} of {total}" / "{n} daripada {total}").
     Under each of the three counts, in faint ink, `evals.time` ("median {median} s, slowest {slowest} s" / "median {median}
     s, paling lambat {slowest} s"). When the warnings set was not run, its cell prints `evals.not_run` ("Not run" / "Tidak
     dijalankan") and no time line. The row of a model that is `in_use` carries, under its name, the words `evals.in_use`
     ("The desk runs on this one" / "Meja berjalan atas model ini"): words, never a colour alone. A model name and the
     script path are names, printed as they are in both languages.
   - Under the table, for each model that has misses, the heading `evals.misses` ("Where {model} was wrong" / "Di mana
     {model} silap") and a table of its misses with the headers `evals.miss.case` ("Case" / "Kes"), `evals.miss.expected`
     ("Expected" / "Dijangka") and `evals.miss.got` ("Got" / "Diterima"). This table is a diagnostic: `case`, `expected` and
     `got` are printed as stored, in mono, the one exception on this page to the rule of `AGENTS.md` on stored values; a
     `got` of "no answer" prints `evals.no_answer` ("No answer" / "Tiada jawapan"). A model with no miss gets the line
     `evals.no_misses`: "{model}: no wrong answer on the cases with a written answer." / "{model}: tiada jawapan salah pada
     kes yang ada jawapan bertulis."
   - Then three lines in faint ink. `evals.note.sets`: "Buyer replies: {replies} sample replies with the answer written
     beforehand, some written to trick the model. Notices: {notices} sample road-closure notices. Real warnings: {warnings}
     MetMalaysia warnings of at most {max_chars} characters from the open dataset {dataset}." / "Balasan pembeli: {replies}
     balasan contoh dengan jawapan ditulis lebih awal, sebahagiannya ditulis untuk memperdaya model. Notis: {notices} notis
     contoh penutupan jalan. Amaran sebenar: {warnings} amaran MetMalaysia yang tidak melebihi {max_chars} aksara daripada
     dataset terbuka {dataset}." `evals.note.limit`: "Nobody wrote the answers for the real warnings. That count is how many
     of the model's records passed the desk's own check: a district the registry knows, a quote that is in the text, and
     enough confidence. A record can pass that check and still be wrong. The desk itself reads weather warnings with code;
     the model reads only notices that arrive as free text." / "Tiada sesiapa menulis jawapan untuk amaran sebenar. Kiraan
     itu ialah bilangan rekod model yang lulus semakan meja sendiri: daerah yang dikenali daftar, petikan yang ada dalam
     teks, dan keyakinan yang mencukupi. Rekod boleh lulus semakan itu dan masih salah. Meja sendiri membaca amaran cuaca
     dengan kod; model hanya membaca notis yang tiba sebagai teks bebas." `evals.ran`: "Run on {date} with
     scripts/eval-models.ts." / "Dijalankan pada {date} dengan scripts/eval-models.ts.", `{date}` from `ran_at` through
     `Intl.DateTimeFormat` with `dateStyle: "long"`, `timeStyle: "short"`, `timeZone: "Asia/Kuala_Lumpur"` and the locale
     `en-GB` or `ms-MY`.
   - Ink on the page's paper; below the tape no vermilion, no new colour, no icon, no card. On a phone a table may scroll
     sideways inside its own box; the page itself never does.
8. Visual check on port 3118 (`timeout 300 npx next dev -p 3118`; if the port is busy, print `PORT BUSY 3118` and stop).
   First write a file to look at: `REDAH_FAKE_MODEL=1 node --import tsx scripts/eval-models.ts --out data/evals.json` (this
   form, as `tests/dataset/fixtures.ts` runs a script; `npx tsx` opens a socket the sandbox may refuse). Then `npx
   playwright screenshot --viewport-size=1440,900 --full-page http://127.0.0.1:3118/evals shots/u9-evals.png` and the same
   with `--device="iPhone 13" --full-page` into `shots/u9-evals-iphone.png`. Open them with your image viewer: one row named
   `recorded answers`, the line that says these are recorded answers, 21 of 21 replies, 2 of 2 notices, "Not run" for the
   warnings, 0 of 23 without an answer, and on the phone the page does not scroll sideways. Then delete `data/evals.json`
   and check that `git status --short` does not list it. Never run `npx playwright install`.

Record in `decisions/U9.md`: the prompt of a warning case carries the demo clock as its reference time, as every notice on
the desk does, and no count of this card depends on it; and that a failed reply call is never counted as a right `unclear`.

Done when: `npm run gate -- U9` prints `GREEN`, and these hold in tests that never call the network:
- `parseCsv` reads a header and two rows written inside the test, one with a comma inside quotes and one with a doubled
  quote, with `\r\n` line ends.
- `replyCases()` gives 21 cases, 7 of them expected `relocated`; `noticeCases()` gives 2.
- `warningCases` on a CSV written inside the test (a row with another title, a row longer than `max_chars`, two rows with
  the same text, and four rows that qualify) with `count` 2 keeps the rows a hand count gives.
- With `getModel()` under the test environment (`REDAH_FAKE_MODEL` is `1`): replies answered 21, `intent` 21, `relocated`
  7, `relief_centre` 7, `district` 7; notices answered 2, `exact` 2; no misses.
- With a model written inside the test whose `classify` always returns `still_here` (place null, `evacuation_centre`
  false, district null): `intent` 3, `relief_centre` 0, `district` 0, and 18 misses.
- With a model whose `complete` returns five records for the warning text "Thunderstorms, heavy rain and strong winds are
  expected over the state of Johor (Mersing) until 12:00 PM; Tuesday, 10 November 2026.": `records` 5 and `accepted`,
  `unknown_district`, `quote_absent`, `low_confidence` and `no_district` 1 each. Each record has type `storm`, state
  "Johor", level `warning`, `expires_at` `2026-11-10T12:00:00+08:00` and, unless said otherwise, district "Mersing", the
  quote "heavy rain and strong winds" and confidence 0.9; the second has district "Atlantis", the third the quote "a river
  burst its banks", the fourth confidence 0.2, the fifth district null. The model returns them through `schema.parse(...)`,
  as the model written in `tests/signals/normaliser.test.ts` does.
- With a model whose two methods throw: every set has `answered` 0 and `median_ms` 0, replies `intent` 0, notices `exact`
  0, 23 misses that each have `got` "no answer", and `runModel` still returns.
- `reportRows` on a report of two models written inside the test sets `in_use` on the model named in `current` only, also
  when `report.configured` names the other one; gives `warnings_run` false when `sets.warnings` is 0; and gives the calls
  without an answer a hand count gives. `parseReport` returns null for text that is not JSON and for JSON without `models`.

If time runs short, the phone shot is the first thing to leave out; say so in your last message. The tests are not.

Out of scope: changing `config/models.json` or choosing a model from the result; calling the live model from a test or from
the page; opening `/evals` to public requests (it answers 404 there, as `/sources` does); the desk, the stage, the landing
page; `package.json`.

Files you own: `app/evals/**`, `src/evals/**`, `scripts/eval-models.ts`, `config/evals.json`, `locales/ms/evals.json`,
`locales/en/evals.json`, `tests/evals/**`, `decisions/U9.md`, and the two edits of Deliver 1 in `src/lib/model.ts` and
`src/chat/classifier.ts`. Do not touch anything else, in particular `package.json`, the lockfile, `config/models.json`,
`data/fixtures/**` and other cards' folders.
Test files that must exist when you finish (`npm test` lists them): `tests/evals/csv.test.ts`, `tests/evals/cases.test.ts`, `tests/evals/run.test.ts`, `tests/evals/report.test.ts`.
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
