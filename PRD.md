# Redah: product requirements (v1, for the build day)

Redah is a disruption desk for e-commerce parcel delivery. It turns public signals (river gauges, weather warnings, relief-centre lists, free-text
bulletins) into per-parcel decisions from a fixed menu, talks to the buyer in Malay or English, hands sellers an appeal pack, and
extends itself with new playbooks written as tested code when a new kind of disruption appears. Everything here is a specification.
No product code exists before the build day; all code is written on the day with Codex.

Read this file first, then `AGENTS.md`, then your task card in `cards/`.

## 1. Problem and users

When a district floods, thousands of open orders become judgment calls at once: ship or hold, which hub, is the buyer still at the
address or at an evacuation centre, who tells them, and whose fault the late shipment is. Platforms respond in bulk (nationwide
"expect delays" notices, deadline extensions nationwide or by area) and sellers appeal penalty points afterwards, with evidence. The signals exist
in public (JPS river gauges, MetMalaysia warnings, JKM evacuation-centre lists, road closures) but arrive as web tables and
bulletins, not as a decision about one parcel.

Users, in order of who carries the cost of a failed attempt today:
- Ops desk (platform delivery operations or seller support), the primary user: for cash-on-delivery orders the platform pays the delivery cost when a parcel is returned or rejected
  (a large platform's own seller FAQ says so) and today answers a flood with bulk notices by state. Wants a decision per
  order, only escalations to look at, full evidence for each, and the right to approve new playbooks.
- Buyer: wants one short message that fits their situation and a way to say "I moved".
- Seller whose own area floods: wants to know which orders are affected, what was done, and a ready appeal pack, because penalty
  appeals for disaster delays need valid evidence and take about seven working days (the same platform's seller help pages).

## 2. Scope on the day and non-goals

In scope: Malaysia, parcels only, flood as the live scenario (live JPS, MetMalaysia and JKM relief-centre readings on 5 December plus a replay of a
recorded flood window), synthetic orders, two playbooks shipped (`flood`, `storm`), one playbook (`road-closure`) written live by the
compiler from a bulletin, three screens in Malay and English, the replay with metrics, the seller appeal pack.

Non-goals: real Shopee data or any scraping of Shopee; refunds, cancellations or compensation by the agent; courier routing inside
hubs; buyer identity verification; production hosting; mobile apps.

## 3. Vocabulary

- Order: one parcel to one buyer address with a promise date.
- Signal: one raw fetch from a source (a JPS table for a state, a MetMalaysia warning list, a pasted bulletin).
- Disruption record: a normalised statement "district X in state Y has disruption type T at level L until time E, confidence C".
- Playbook: versioned code that maps (order, active disruption records) to a proposal. Playbooks are the only place where policy lives.
- Proposal: the playbook's suggested action with reasons and evidence references.
- Guard: deterministic checks that a proposal obeys the action menu and the money rule before it is applied.
- Action menu (fixed): `deliver_as_normal`, `hold_at_hub`, `redirect_pickup_point`, `redirect_new_address`, `escalate`.
- Escalation: a queue item for a human with the full context. Money (refund, cancel, compensate) only ever happens here.
- Promise date: the date shown to the buyer; moving it is allowed only within configured limits.
- Evidence pack: a printable document for one seller listing affected orders, signals, actions and messages.

## 4. Signals

Sources (all public; configured in `config/sources.json`):
1. JPS public water-level tables, one HTML page per state:
   `https://publicinfobanjir.water.gov.my/aras-air/data-paras-air/aras-air-data/?state=<CODE>&district=ALL&station=ALL&lang=en`.
   Columns: index, station id, station name, district, main basin, sub basin, last updated, water level, normal, alert, warning,
   danger. State codes: PLS KDH PNG PRK SEL WLH NSN MLK JHR PHG TRG KEL WLP SAB SRK. Poll every 15 minutes at most, one request per
   state, a descriptive user agent. Fixtures for tests live in `data/fixtures/jps/`.
2. MetMalaysia warnings: `https://api.data.gov.my/weather/warning/` (JSON list; fields include `warning_issue.issued`,
   `warning_issue.title_bm`, `warning_issue.title_en`, `valid_from`, `valid_to`, `heading_en`, `text_en`, and Malay text).
   The trailing slash matters (without it the API answers 301). The 7-day forecast is at `https://api.data.gov.my/weather/forecast/`.
3. JKM InfoBencana relief centres (PPS) by district: `https://infobencanajkmv2.jkm.gov.my/landing/index.php` (HTML, refreshed
   about hourly). The statistics table has columns disaster type (`BENCANA`, e.g. `Banjir`, `Tanah Runtuh`), state, district, open
   centres, families, evacuees, capacity. Fixture: `data/fixtures/jkm-pps-2026-11-17.html`. Why it is a signal and not only a label:
   of the 6 districts with open flood centres at 13:10 on 17 November 2026, river gauges had reached warning or danger at some
   hour since 6 November in 4, danger in 3, and warning or danger at 14:14 that day in 1. The district with the most centres
   (Larut, Matang dan Selama, 7 centres) has 8 gauges; none reached warning (alert in 7 of about 2,160 hourly readings). Manjung
   has no gauge in the public table. Gauges miss local floods.
4. Bulletins: free text pasted by the desk or read from a file (agency notices, road closures, news). Stored verbatim.

Note: `https://api.data.gov.my/flood-warning/` exists but its readings stopped on 23 February 2024. Use it only as a station registry
(coordinates, thresholds) from `data/ref/stesen-jps-datagovmy-2024-02.json`; never for current levels.

Derivation rules (deterministic, in `src/signals/derive.ts`, thresholds in `config/thresholds.json`):
- JPS station at or above `danger` gives the station's district level `danger`; at or above `warning` gives `warning`; at or above
  `alert` gives `watch`. A district takes the highest level among its stations. Expiry = last reading time + 6 hours. Confidence
  0.9 when the reading is under 3 hours old, 0.6 when older, 0.3 when the page could not be refreshed and the last snapshot is used.
- MetMalaysia heavy rain or thunderstorm warnings give level `watch` for the districts named in the text (match district and state
  names through `data/ref/padanan-daerah.json` `registry_state` and `met_to_registry` first, then the registry by normalised name;
  unmatched text goes to the desk as a note). Expiry = `valid_to`. Only warnings titled thunderstorm, heavy
  rain or continuous rain count (marine warnings about strong winds and rough seas give nothing); a state named without a district
  list covers every registry district of that state, and districts listed in brackets after a state cover only those; `valid_from`
  and `valid_to` carry no offset and are Malaysia time. A text can hold numbered sections ("1) … 2) …", 10 of 158 recorded texts
  since 5 November), each ending at its own "until …"; read every section (a parser that reads only the first one drops states
  without an error), and when the same text repeats in several entries, each district keeps one record with the earliest start
  and the latest end among them. Recorded example: `data/fixtures/met-warning-sections.json`.
- A district with at least one open JKM centre for `Banjir` gives a `flood` record at level `warning` (not `danger`: centres can stay
  open after the water falls; the oldest flood centres still open in Kuala Selangor on 17 November had opened on 5 November, while
  that district's gauges read normal), with the centre count and evacuee count as evidence. Expiry = page update time + `pps_expiry_hours` (default 3);
  confidence `pps_confidence` (default 0.8); URL in `config/sources.json` as `jkm_pps_url`. Other disaster types give `other` records shown to the desk. When a gauge gives the same district
  `danger`, the district keeps `danger` (highest level wins). Districts are matched to the registry through `data/ref/padanan-daerah.json`,
  then by normalised name; unmatched rows go to the desk as a note.
- Bulletins go through the normaliser: a GPT call with a JSON schema returns zero or more disruption records with `type`, `state`,
  `district`, `level`, `confidence`, `expires_at`, `quote` (the sentence it relied on). Records with confidence below
  `bulletin_min_confidence` are shown to the desk for confirmation instead of being applied. The model never chooses actions. When the normaliser call fails
  or times out, the bulletin becomes a desk note `needs review: model unavailable` and nothing is applied. A record without a district,
  or with a district the registry does not know (a corridor, a town), is stored `needs_review` with that reason and never applied.
  With `REDAH_FAKE_MODEL=1` the normaliser returns the recorded output for the two sample bulletins
  (`data/fixtures/bulletin-landslide.records.json` and `bulletin-landslide-live.records.json`), labelled "recorded run", and
  `needs review: model unavailable` for any other text, so the compiler step of the demo still works when the network fails.

Disruption types in v1: `flood`, `road_closure`, `storm`, `other`. A record with a type that has no enabled playbook is still stored
and shown; the desk can send it to the compiler (section 11).

## 5. Orders

Synthetic order book, generated by `npm run seed` from `config/seed.json` (defaults: 2,000 orders, 40 sellers, dispatch dates across
the last 3 days, promise dates 2 to 5 days out). Addresses use real postcodes and cities from `data/ref/poskod-malaysia.json` and
districts from the station registry; spread orders over districts by population from `data/ref/penduduk-daerah-dosm-2026.json`
(DOSM, 1 January 2026, thousands), not by a target share. The replay reports the share of orders a scenario actually touches; do not
tune it. For scale: the six districts with open flood centres on 17 November 2026 held 3.7 percent of the population (DOSM splits Larut, Matang dan Selama into
"Larut Dan Matang" and "Selama"; `data/ref/padanan-daerah.json` maps these and the other DOSM names that differ from the
registry, such as "Ulu Langat" for Hulu Langat).
Buyer names are generated; phones are masked strings; `buyer_lang` is `ms` for 70 percent and `en` for 30 percent.

Order fields: `id`, `seller_id`, `buyer_id`, `buyer_name`, `buyer_lang`, `buyer_phone_masked`, `address` (`line`, `postcode`, `city`,
`district`, `state`), `hub_id`, `items_summary`, `value_rm`, `cod`, `status`, `promise_date`, `dispatched_at`, `created_at`.

Order status: `open` (not yet dispatched), `in_transit`, `held`, `awaiting_buyer`, `redirected`, `escalated`, `delivered`, `failed`.

## 6. Decision engine

Time: every module asks `src/lib/clock.ts` for "now" (expiry, reading age, promise dates, seed dates, and the time stamped on
every message, audit entry and escalation, so a chat sent during the demo never shows the wall clock beside a recorded header). The data mode comes from
`config/clock.json` `mode`: `recorded` (the default) or `live`; the environment variable `REDAH_OFFLINE` overrides it when set (`1`
recorded, `0` live), so the server, `poll`, `seed` and `replay` agree without shell-specific syntax (the build laptop runs WSL, with PowerShell as its fallback).
In `recorded` mode `now()` returns `config/clock.json` `demo_now` (the hour named in `data/fixtures/README.md` for the recorded
window), so records read from November fixtures are still active on the day; the replay sets it hour by hour and tests set it
directly. Without this, every recorded record has expired by 5 December and the offline demo shows no affected orders. `clock.ts`
also reports the mode (`mode()`); the header shows it (section 10).

Loop (`npm run poll` runs it once; the desk runs it every 15 minutes while open):
1. Fetch signals, derive disruption records, expire old ones.
2. For every order that is not delivered, failed or escalated and whose district has an active record: select enabled playbooks for
   the record types (highest level first), ask each for a proposal, take the first non-null proposal. An order still held (`held`
   or `awaiting_buyer`) whose district has no active `warning` or `danger` record any more goes to the playbook that held it,
   whatever records remain (its release, section 7); a null proposal releases it with `deliver_as_normal`.
3. Guard the proposal: action in the menu; no money; `hold_at_hub` promise date within `max_hold_days`; a redirect needs either a
   buyer-confirmed location in the same district or a configured pickup point in that district; nothing goes into a district whose
   highest active level is `danger` (`deliver_as_normal` and both redirects are refused there, whichever playbook proposed them, a
   compiled one included); at most `max_actions_per_order_per_day`; two records of different types at the district's highest level
   raise the confidence requirement to `conflict_min_confidence` (`config/thresholds.json`, default 0.8); a lower-level record of
   another type (a storm `watch` beside a flood `danger`) never conflicts, it only adds its tag. A failed guard becomes `escalate`
   with the guard reason.
4. Apply: update status and promise date, create a buyer message if the proposal asks for one, write one audit entry.
5. Idempotency: the same order with the same active records, the same playbook version and the same latest buyer reply produces no
   second action. A new classified reply is a new input, so the playbook decides again (at `warning`, a `relocated` reply after a hold
   gives the redirect).

The engine has one entry point for a single order, `decideOrder(db, orderId)` (steps 2 to 5 for that order), used after every classified
buyer reply and by playbook approval, so every change goes through the same playbooks, guard and audit.

Audit entry fields: `id`, `at`, `order_id`, `disruption_ids`, `order_before`, `playbook_id`, `playbook_version`, `proposal`,
`guard_result`, `action_taken`, `actor` (`agent` or `human:<name>`), `message_id`.

Promise date rule for a hold: the later of the original promise date and the latest `expires_at` among the active records plus
`handling_days` (a hold never moves a promise earlier), capped at `max_hold_days` from the original promise date; beyond the cap the
engine escalates instead of holding.

## 7. Playbooks

A playbook is one TypeScript module under `src/playbooks/<id>.ts` that exports a `propose(order, records, context)` function returning
a proposal or null, plus `meta`: `id`, `version`, `disruption_types`, `citations` (source URLs or bulletin ids), `description_ms`,
`description_en`. Each playbook has tests under `tests/playbooks/<id>.test.ts` that cover every branch with fixtures. The registry
(`config/playbooks.json`) lists one `RegistryEntry` per playbook version: `id`, `version`, `enabled`, `priority` (default 0; two
enabled playbooks for one type need different priorities), `approved_by` (the name in `config/desk.json` `operator`: v1 has no accounts), `approved_at`. Disabling a version is the rollback.
`context` is built by the engine from the database: `now`, the latest classified buyer reply for the order (`intent`, `place`,
`evacuation_centre`, `district`, time) or null, the time of the last question sent or null, the configured pickup point in the
order's district or null, and the promise and action config. Playbooks never read the database or the clock themselves.

Shipped playbooks:

`flood` (v1):
- District level `danger`: hold at hub with status `held` (never `awaiting_buyer`: the hold does not wait for an answer), promise
  date by the rule in section 6, send the "are you still at this address" question if the buyer has not answered one in the last
  24 hours. Any reply keeps the hold: nothing goes into a district at danger, not even
  to a pickup point or a new address there (the guard refuses it too, section 6). The reply is stored, and the first loop run after
  the district drops to `warning` applies the `warning` rules to it (a `relocated` reply then gives the redirect).
- District level `warning`: ask the buyer first: until a reply, `hold_at_hub` with status `awaiting_buyer` (promise date by the rule
  in section 6) and the `ask_still_here` question, so no attempt goes out before the buyer answers; `still_here` gives `deliver_as_normal`; `relocated` to an evacuation centre (the
  classifier flag in section 8) gives `redirect_pickup_point` to the configured point in the order's district, because parcels are
  not delivered into relief centres; `relocated` to another place gives `redirect_new_address` when the classifier names the same
  district as the order, and otherwise `redirect_pickup_point`; no configured point gives `escalate`. No reply within
  `buyer_reply_hours` gives `hold_at_hub`.
- District level `watch`: `deliver_as_normal`, tag the order `watch`, no message (no spam).
- Release (an order this playbook still holds, once its district has no `warning` or `danger` record; section 6 step 2): a stored
  `relocated` reply gets the redirect of the `warning` rules; otherwise `deliver_as_normal`, which returns the order to its status
  before the hold.
- Several records: use the highest level.

`storm` (v1):
- A MetMalaysia thunderstorm or heavy-rain warning gives level `watch` for the named districts: `deliver_as_normal`, tag the order
  `watch`, no message. Level `warning` or `danger` from a storm bulletin is handled like `flood` at that level (reuse, do not copy).

`road-closure` (written live on the day by the compiler, section 11; this is the expected behaviour so the team can judge the
output and write the acceptance test when approving it, and the default `policy_intents.road_closure` text in `config/compiler.json`
that the compiler receives):
- One record per affected district (the corridor stays in the record's `quote`). Orders to those districts: `hold_at_hub` with promise date by the rule,
  and an informational message with the new date only when the date moves (none when the original promise still holds; no question).

## 8. Buyer chat

Outbound messages come from templates in `config/templates.json`, keyed by template id and locale, with the order id, the item
summary and dates filled in. The two first templates: `ask_still_here` (question) and `new_promise_date` (information). The engine stores the outbound messages
its proposals ask for as rows (template id, locale, order, time); the chat stores the buyer's replies and the confirmation it sends
after a reply; the chat screen renders every row from the templates.

Inbound replies go through a classifier: a GPT call with a JSON schema returning `intent` (`still_here`, `relocated`, `unclear`,
`complaint_or_money`) and, for `relocated`, a `place` string, whether it names an evacuation centre, and the `district` it names
(matched to the registry, or null when unknown). Then:
- `still_here` or `relocated`: the playbook decides (section 7) and the buyer gets the confirmation for what was decided:
  `confirm_redirect`, `confirm_deliver`, or `confirm_hold` when the order stays held (a district at `danger`). When `runLoop` later
  applies a redirect from a stored reply (the district dropped from `danger`), the engine stores `confirm_redirect` itself, because
  no new reply triggered that decision.
- `unclear` twice, or `complaint_or_money` once: `escalate` with the thread attached. Unclear replies count against the open
  question only; a reply when no question is open is stored and changes nothing, except `complaint_or_money`.
- No reply within `buyer_reply_hours`: handled by the playbook as no reply.
- After storing a classified reply, the chat calls the engine's `decideOrder(db, orderId)` (section 6); it never applies an action itself.
- The classifier receives only the reply text and the order's district and state, never the buyer's name, phone or street address.
- With `REDAH_FAKE_MODEL=1` the classifier returns the outputs in `data/fixtures/replies/expected.json` for the sample replies and
  `unclear` for any other text.
- When the model call fails or takes longer than `model_timeout_ms` (`config/models.json`, default 8000), the reply is stored as
  `unclear` with the reason `model unavailable` (a second `unclear` escalates as usual) and the thread shows "rules only".

The chat screen (`/chat/[orderId]`) is a simulator that shows the thread as the buyer would see it and lets the demo type a reply.
Messages are stored with direction, locale, template id, the classifier output (`intent`, `place`, `evacuation_centre`, `district`)
and time, so the playbook can read where the buyer went.

Voice replies (card V): the buyer may answer with a voice note instead of typing, in Malay or English. The audio is transcribed
(`config/models.json` `transcribe`; the fake model returns the transcript in `data/fixtures/voice/expected.json`, matched by the
file's SHA-256), the transcript goes through the same classifier and the same `handleReply` as a typed reply, and the thread shows
the voice note with what the model heard. A failed transcription stores the note with no transcript and counts as `unclear`.

Try it on your own phone (card Q): a QR code on the stage and the landing page opens `/try` on a judge's phone through the public
link; each visitor gets one demo order of their own and answers by call or chat, and that parcel moves on the desk.

Voice calls (card C): the desk can also call the buyer about a held parcel as a live voice call in the browser (OpenAI Realtime
over WebRTC, `config/models.json` `realtime`, settings in `config/call.json`). The agent asks the order's open question
(`ask_still_here` in the order's locale), listens, and passes the buyer's words through the same `handleReply` (`kind: "call"`),
so the classifier, the playbook and the guard decide; the agent only reads back the confirmation that was stored. A person
presses Answer; nothing calls anyone automatically. Without the model the call screen says "rules only" and links to the chat.

## 9. Seller evidence pack

`/seller/[id]` shows affected orders with the signal that affected each, the action taken, the messages sent and the timestamps.
"Download appeal pack" renders a printable page (and a Markdown file) with: seller id, period, a table of orders (id, destination
district, promise date before and after, action, evidence reference), the list of signals with source URLs and reading times, and
the message log. Wording in Malay and English from locales.

## 10. Desk screens

Three screens, Malay and English (toggle in the header, English by default because the judges read English, locale files
`locales/<lang>/<module>.json`, no UI text in code), usable at 390 px width, plus the presenter stage `/stage` (card P):
1. `/ops`: a map of Peninsular Malaysia with one marker per district by level (district centroids from the station registry are enough);
   a live signal panel (latest JPS readings above `alert`, active MetMalaysia warnings, their reading times); the affected-orders table
   with filters (state, district, action, status) and an audit drawer per order (each entry has chips naming who decided each step:
   Model for the classification only, Playbook <id> v<version>, Guard pass or its reason, Human <name>); the escalation queue with resolve buttons (resolve
   with a note, or hand to a human action); a "paste bulletin" box that runs the normaliser and shows the records it produced, with a
   "write a playbook" button when a record type has no enabled playbook; the playbook list with enable and disable per version.
   Counts: an order "needs action" when its action is not `deliver_as_normal`; `watch`-tagged orders are a separate count (at
   `demo_now` the thunderstorm warning tags about half of all seeded orders `watch`, while about 160 need action). The table
   lists the orders that need action by default, `watch`-tagged ones behind a switch, in pages (`DESIGN.md`), so the screen
   still renders in under a second.
2. `/seller/[id]`: section 9.
3. `/chat/[orderId]`: section 8.

Visible change on `/ops` (the winners of earlier editions showed the agent's work and its effect on screen; a judge should not
have to be told):
- Order on the page: the headline, one sentence built from the board's own counts that says what is happening and what is at stake
  ("Flood warnings in 8 districts put 159 orders at risk.", `DESIGN.md`); under it the lead, which says what a warning does not
  prove and what Redah does about it ("A flood warning does not mean every street is flooded. Redah asks each buyer first, then
  holds, redirects or delivers their order."); the response strip: four counts (buyers asked and awaiting a reply, held at the
  hub, redirected, need your decision), each a link to the table filtered to that status, drawn as four lanes that hold one box
  for each order, with the hour chips (section 12), which drive it, at its top (`DESIGN.md`, Floor); a panel that shows the latest order Redah
  handled as its consignment note (the signal, the question sent, the buyer's reply, the action, in the order they happened);
  then the board, whose rows link to the table filtered to that district; then the map with the escalation queue, beside the
  latest signals; then paste a bulletin beside the playbooks and the compile run (section 11); the affected-orders table last.
- Every screen re-reads its data every `refresh_seconds` (`config/desk.json`, default 5) while the tab is visible, so a reply typed
  in `/chat` in a second window shows on `/ops` without a reload. A row whose latest audit entry is newer than the page's first load
  is marked changed, with one line naming the change ("Changed: buyer reply read as relocated, redirect to pickup point"). The
  audit entry's SQLite `rowid` decides "newer": in recorded mode the business clock stays at `demo_now`, so time cannot.
- After an approval, "Show N replanned" filters the table to exactly the orders that approval replanned, the old promise date
  struck through beside the new one.
- The address keeps the view, so each demo beat is one bookmark: `/ops?panel=bulletin`, `/ops?panel=replay`,
  `/ops?order=<id>` (follow one order: its note and its box), `/ops?order=<id>&audit=1`, `/ops?replanned=1`, `/ops?at=<HH:MM>`,
  `/ops?follow=bulletin` (the latest bulletin's sheet in the note's place) and `/ops?only=compiler` (the playbooks and the
  compile run alone, for the stage's side column).
- Each bulletin record shows its quote and its confidence against `bulletin_min_confidence` ("0.92, above 0.70, applied" or "0.55,
  below 0.70, needs review"); a needs-review record with a known district has a Confirm button (the record becomes active with
  `confirmed_by` set to the desk); a record without a known district says so and cannot be confirmed.
- The audit entry for a classified reply shows what the model read (intent, place, district; the district is the one the model
  named, or the order's district when the reply names none) and, when that district has a JKM record, its centre count and reading time ("JKM 13:10: 6 centres open there"), so the model's reading sits beside public evidence.

Every screen's header shows the data mode next to the locale toggle, from `src/lib/clock.ts` (section 6): `Replay · official
signals of <demo_now>` in Malaysia time when offline, otherwise `Live · official signals`, and always `Synthetic orders`; with `REDAH_FAKE_MODEL=1` also `Model offline (rules only)`, so it
is never unclear which data is recorded and which is live.

Design: `DESIGN.md` (written text and two layout sketches; no reference images): the floor of a sorting hub seen from above, every order a parcel
in one of four lanes; no decorative animation; Barlow, Barlow Condensed and JetBrains Mono; yellow for the floor, vermilion only
for the order being followed, levels as words on chips; tables with sticky headers; every
state (empty, loading, error) has copy in both locales.

## 11. Playbook compiler (the adaptive part)

`npm run compile-playbook -- --bulletin <file>` (also triggered from the desk) does, with the Codex SDK (`@openai/codex-sdk`, thread
`runStreamed` with a prompt that contains the playbook contract from section 7, the bulletin text, the disruption record, the test
conventions, and the desk's policy intent for the new type: one plain sentence from `config/compiler.json` `policy_intents`, shown
and editable next to the button, because policy is the desk's decision and the code is Codex's; without it a live practice run
wrote a playbook that postponed everything and ignored the dates):
1. Codex writes only `src/playbooks/<new-id>.ts` and `tests/playbooks/<new-id>.test.ts`; then the compiler's own code adds the
   registry entry with `enabled: false` and a `decisions/<new-id>.md` entry that quotes the bulletin, and discards any model edit to
   other files (a model that edits the registry could otherwise enable its own playbook). All of it lands in the running checkout,
   so approval only flips `enabled`. The prompt tells Codex not to open `tests/acceptance/` or the fake runner's known answer
   (`src/compiler/fake/`), so the live playbook is written from the bulletin and the contract, and the desk shows its diff.
2. Run `npm test`. If red, retry once with the failure output. If still red, stop and report.
3. Copy the generated files into a temporary `git worktree` and commit them there on a new branch `playbook/<new-id>-<n>` (n = the
   next unused number; the demo clock is fixed, so a time stamp would repeat); the running checkout never switches branch. Push it and
   open a pull request (`gh pr create`) when `config/compiler.json` `open_pr` is true, else print the diff. Every judging session
   compiles again, so branch names never repeat and no pull request is opened after the freeze.
4. Return the PR link and the test summary to the desk. The desk shows "approve", which first runs the team's acceptance tests
   (`npm run accept`, files in `tests/acceptance/`, written by Codex in the T6 lane from the plain-language lines in
   `ujian-tingkah-laku.md` 25b and never by the compiler run itself; they sit outside `npm test` because they fail until a compiled
   playbook exists), then sets `enabled: true`, re-runs the engine for the affected orders and shows how many it replanned and how many promise dates
   moved. Red acceptance tests block approval.
5. `npm run demo-reset` removes compiled playbooks, their tests and registry entries, restores the files the compiler touched
   (`git checkout --` for tracked files, delete for new ones) so `git status --short` is empty, reseeds (the seed empties the order book
   and what a session added to it first), deletes pasted bulletins with their records and the compile runs, and polls offline,
   so every judging session starts from the same state (checked on the real database: no buyer reply, escalation, compiled
   playbook or pasted bulletin left). It ends with the demo-state check (`ujian-tingkah-laku.md` 43) and prints `GREEN` with
   the counts, or `RED` with what is missing.
6. When a live compile fails or runs past `compile_timeout_s` (`config/compiler.json`, default 240), the desk offers "Use the 15:00
   run": it loads that run's files from its branch (the branch and pull request number the director writes into
   `config/compiler.json` `rehearsal` after the 15:00 run) into the running checkout, labelled "Replayed from the 15:00 run, PR #N"; the
   acceptance tests and the approval stay live.

The desk shows the run as it happens. A "Compile run" panel beside the playbooks lists each step with its elapsed time, read from
the `compile_events` table that the compiler writes while it consumes the `runStreamed()` events: a `todo_list` when it first
appears (`item.started`; the SDK completes it only when the turn ends, so later `item.updated` and `item.completed` events update the same row), a
`command_execution` row when it starts (shown as running), updated with its exit code when it completes (one row per command), and the `item.completed` of a
`file_change` (one row per file written; one event can carry several) and of an `agent_message` (Codex's summary); `turn.failed` and `error` end the run as failed. The compiler's own steps follow in the same
table: the file guard (only the two allowed files changed), `npm test` N/N, the registry entry written disabled, the branch
committed; on approval, the acceptance tests b1 to b5 by their plain names, the enable, and the replanned counts. "View code" opens
the two generated files read-only (`/api/compile/<runId>/code` returns only those two paths): with `open_pr` false during judging
there is no pull request to show, and the 15:00 rehearsal PR stays linked from "Replayed from the 15:00 run". The fake runner
emits the same event sequence, so the tests and the offline demo show the same panel.

The running server never imports playbook modules: a built Next server cannot import a playbook written after `next build` ("Cannot
find module", measured 25 Nov 2026, while `tsx` loads it), so every engine run started from a route (approval, `decideOrder` after a
chat reply, the desk's loop) runs `scripts/engine.ts` in a `tsx` child process; tests call the engine directly. Commands a route
starts (`npm test`, `npm run accept`) get `NODE_ENV=test`, because they inherit `production` from `next start`. The app listens on
127.0.0.1 only (`dev` and `start` scripts pass `-H 127.0.0.1`): `/api/compile` starts an agent and has no login, and the venue
Wi-Fi is shared.

Safety: the compiler can only use the playbook API; the guard still validates every proposal at run time; the compiler never edits
the engine, the guard, the action menu or the config limits; those paths are listed in `config/compiler.json` as read-only.

Measured on the day: minutes from bulletin to a green test run, and to an approved playbook.

## 12. Replay and metrics

`npm run replay -- --scenario <name> --policy <agent|deliver_anyway|hold_all>` steps through a scenario hour by hour:
- Scenario file (`data/scenarios/<name>.json`): a timeline of disruption records (built with `scripts/build-scenario.ts`
  from the recorded JPS hour folders, the JKM page and the MetMalaysia warnings, so each hour matches what the live desk would have
  shown, or written by hand), a seed for the order book, and the simulated courier model.
- Courier model (`config/sim.json`): an attempt into a district at level `danger` fails with probability 0.7, at `warning` 0.3,
  otherwise 0.05; a held order is not attempted; a redirected order succeeds with probability 0.9; the buyer replies within the
  window with probability 0.6 and says `relocated` with probability 0.3 when the district is at `danger`.
- Policies: `agent` runs the engine; `deliver_anyway` never holds; `hold_all` holds every order in a state that has any record.

Metrics written to `replay/<scenario>-<policy>.json` and printed as a table:
- failed delivery attempts (count) and attempts avoided versus each baseline;
- share of affected orders resolved without a human (final status not `escalated`);
- escalations, messages sent, replies handled;
- late orders (delivered after the original promise date) and average days late;
- model calls and estimated cost per 10,000 orders;
- share of orders the scenario touched (from the population-weighted book, reported, never tuned);
- signal coverage, when `data/scenarios/<name>.labels.json` exists (districts named in the official Nadma situation report for the
  window, written by the team as data): labelled districts that had an active record, by source (gauges, warnings, relief centres).

Each policy's metrics are one object with these keys (`ReplaySummary` in `src/lib/types.ts`; `/api/replay/latest` returns one per
policy): `policy`, `failed_attempts`, `avoided_vs_deliver_anyway`, `avoided_vs_hold_all`, `resolved_without_human_share`,
`escalations`, `messages_sent`, `replies_handled`, `late_orders`, `avg_days_late`, `model_calls`, `cost_per_10k_orders`,
`touched_share` and `coverage` (null without a labels file, otherwise `{ labelled, gauges, warnings, relief_centres }`).

The `/ops` screen shows the last replay summary so the demo can point at numbers.

`npm run replay -- --scenario window-2026-11-17 --hours` writes `replay/<scenario>-hours.json`: for each recorded hour up to `demo_now`,
starting with the first hour in which an order needs action, the desk as it would have looked at that hour, that is the records active at that hour applied to the seeded order book through the
playbooks and the guard, with no courier simulation and nothing written (the simulated deliveries of earlier hours would otherwise
lower the counts, and the last hour must equal the live desk at `demo_now`): the districts with their level, their needs-action
count and the evidence of the record that set the level (its source and reading time and, for a gauge, the station, the reading
and the threshold it passed; for relief centres, the centres open and the evacuees; for a warning or a bulletin, its title or
type and its end time), the totals, each affected order's level, action and the status that action gives it (`awaiting_buyer`,
`held`, `redirected` or
`escalated`), and the sources that have an active record at that hour. The
`/ops` hour chips read it ("17 Nov · orders at risk, by hour: 11:14 … 15:14 · Latest 15:30", or "Now" in live mode; Play steps through them every `play_step_seconds`): the desk shows the last five hours; choosing an hour
redraws the floor, the board, the map and the table as of that hour, without the latest order panel, with the clock line saying that it is
the replay and nothing is applied; the last chip
returns to the desk as it is. Viewing an hour never writes to orders, messages or audit entries, and without the file the chips are
hidden. Recorded on 17 November 2026: at 11:14 two districts needed action (about 25 orders); at 13:14 the JKM page had relief centres
open in six districts, five of them with quiet gauges (seven districts, about 90 orders); at 15:14 a gauge in Klang (Sungai Rasau) passed danger (eight
districts, about 159 orders).

## 13. Configuration (values live here, code reads them)

`config/sources.json` (state codes, URLs, poll interval, user agent), `config/thresholds.json` (levels, expiry hours, confidence
values, `bulletin_min_confidence` 0.7, `pps_expiry_hours`, `pps_confidence`, `conflict_min_confidence` 0.8), `config/actions.json` (menu, `max_actions_per_order_per_day` 3, redirect rules),
`config/promise.json` (`handling_days` 1, `max_hold_days` 5, `buyer_reply_hours` 12), `config/pickup-points.json` (from
`data/ref/pickup-points.json`: one synthetic pickup point per district of the recorded window and of the sample bulletin),
`config/playbooks.json`
(registry), `config/templates.json` (message templates by locale), `config/seed.json` (section 5 defaults, `in_transit_share`
0.1), `config/sim.json` (the courier model, and `scenario`: the scenario whose `replay/` files the desk reads, default
`window-2026-11-17`), `config/compiler.json` (`rehearsal` empty until the 15:00 run, `open_pr` true, `compile_timeout_s` 240,
read-only paths, `policy_intents` with the `road_closure` text of section 7),
`config/models.json` (model names for the normaliser, the classifier, the transcriber (`transcribe`, card V), the live call
(`realtime`, card C; "gpt-realtime-2.1", measured 4 Dec) and the compiler;
`model_timeout_ms` 8000), `config/clock.json` (`mode` `recorded`, `demo_now`, section 6), `config/desk.json` (`refresh_seconds`
5, `play_step_seconds` 1.5, sections 10 and 12; `operator` "Aiman", the person who approves on the stage),
`config/call.json` (written by card C, not by T0: voice, transcriber, `max_seconds`, push to talk, the agent's instructions per locale),
`locales/ms/*.json`, `locales/en/*.json` (one pair per module). Secrets only in `.env` (`OPENAI_API_KEY`); `.env.example` lists them.

## 14. Architecture, stack, layout, commands

Next.js (App Router) with TypeScript strict, SQLite through `better-sqlite3`, Tailwind, Vitest, Zod for schemas, the OpenAI SDK for
the normaliser and the classifier (structured outputs with JSON schemas), `@openai/codex-sdk` for the compiler, `cheerio` to read the
JPS and JKM HTML tables, `tsx` to run `scripts/*.ts`, shadcn/ui (Radix) parts in `components/ui`, and `@playwright/test`
(dev only) for the screenshots of the visual check (T4, P). The map is an SVG drawn from
`data/ref/peta-semenanjung.json` (no tiles, works offline; `DESIGN.md`). One repository, one process. T0 installs all of
them; no later card can add a package.

```
app/                 routes: /ops, /seller/[id], /chat/[orderId], /api/*
components/ui        shadcn/ui parts (T4; other cards never run `shadcn add`)
src/db               schema, migrations, queries
src/lib              model interface and its fake, i18n, time helpers
src/signals          fetchers, parsers, derive, normaliser
src/orders           seed generator, order queries
src/engine           loop, guard, promise date, audit
src/playbooks        flood.ts, storm.ts, registry (road-closure.ts arrives through the compiler)
src/chat             templates, classifier, thread
src/desk             view models for the three screens
src/compiler         Codex SDK runner, PR helper
src/replay           scenario runner, courier model, metrics
config/  locales/  data/fixtures/  data/scenarios/  tests/  replay/
AGENTS.md  README.md  DECISIONS.md (index)  decisions/ (one file per card)  PRD.md
```

Commands: `npm run dev`, `npm test`, `npm run seed`, `npm run poll`, `npm run engine -- loop` (or `-- decide <orderId>`; what routes run
in a child process, section 11), `npm run replay -- --scenario <name> --policy <p>`,
`npm run compile-playbook -- --bulletin <file>`, `npm run accept`, `npm run demo-reset`, `npm run build`, `npm run lint`,
`npm run verify`, `npm run gate -- <card>`. Every script that a later card implements runs a file in `scripts/` that T0 creates as a
stub, so later cards replace the file and never edit `package.json`.

## 15. Quality bar

- Tests run offline from fixtures; no test touches the network or the OpenAI API (model calls are behind an interface with a fake).
- Every module has behaviour tests from `ujian-tingkah-laku.md`; every playbook branch has a test.
- Engine run for 2,000 orders under 2 seconds on a laptop; screens render under 1 second with the seed data.
- Files under 400 lines; functions under 60 lines; no `any`.
- Screens pass a keyboard-only pass and a 390 px width check; copy exists for empty, loading and error states in both locales.
- `decisions/<card>.md` gets one entry per non-obvious choice (what, why, how to undo); `DECISIONS.md` holds D1, D2 and the index.

## 16. Security and privacy

No real buyer data; synthetic names, masked phones. No scraping of Shopee or any marketplace. Public sources are fetched at a gentle
rate with a descriptive user agent. Bulletins are stored verbatim with their source. A public link (card Q: a tunnel the director
opens from the laptop during judging) reaches only the landing page and the buyer's side for a pool of demo orders, never the
desk, the stage, the compiler or a reset, and live calls through it are capped per hour. The OpenAI key stays in `.env`; the browser
only ever gets a two-minute call key minted by the server (card C), and a call's session never carries the buyer's name, phone or
street address; call audio is not recorded. The compiler runs only on the paths listed in `config/compiler.json`.

## 17. Demo path and fixtures

Fixtures prepared before the day as data: `data/fixtures/jps/<YYYY-MM-DDTHHMM>/jps-<STATE>.html` (recorded pages, one folder per
hour of the chosen window), `data/fixtures/met-warning.json`, `data/fixtures/jkm-pps-2026-11-17.html` (recorded relief-centre page),
`data/fixtures/bulletin-landslide.txt` (a bulletin about a landslide closing the East-West Highway with district names, dated
inside the recorded window; `bulletin-landslide-live.txt` is the same notice dated for a live run),
`data/fixtures/replies/*.txt` (sample buyer replies in Malay and English) with `replies/expected.json` (the classifier output for each,
returned by the fake model), `data/fixtures/bulletin-landslide.records.json` and `-live.records.json` (the normaliser output for the
sample bulletin, returned by the fake model). Scenario files are written on the day:
`scripts/build-scenario.ts` (T7) turns the recorded hour folders into `data/scenarios/<window>.json`, and
`data/scenarios/synthetic-flood.json` (T2) is the hand-written fallback for a dry day.

The demo follows: about a minute before the first sentence, paste the landslide bulletin (type `road_closure`, which has no
playbook yet) in a second tab and start the compiler; live readings on `/ops` (or the recorded window if the day is dry, replayed
hour by hour with the chips); one affected order's consignment note, whose log is its audit; reply as the buyer in the phone
frame of `/stage` (card P: the desk and the buyer's phone side by side in one tab, one key per beat; without it, `/chat` in a
second window beside `/ops`) and watch the parcel move to its new lane; read the compile run and view its code; approve the
playbook and show the replanned orders; open a seller's appeal pack; show the replay table. Each beat is one bookmark
(section 10) and one entry of `config/stage.json`.

Before each judging session: `npm run demo-reset` (section 11), then check that `/ops` shows affected orders and lists no
`road-closure` playbook.

## 18. Questions to settle at 10:00 on the day

- Any context from Sea that changes the scenario (keep the engine, swap the scenario).
- Which models are available in the event environment; set the model names in `config/models.json`.
- Codex Cloud environment: Node 22, internet access for `publicinfobanjir.water.gov.my`, `api.data.gov.my`, `api.openai.com`,
  `registry.npmjs.org`, `infobencanajkmv2.jkm.gov.my`, `ui.shadcn.com` (the fonts are local files); the OpenAI key as an
  environment secret.

## Appendix A: example records

Disruption record:

```json
{"id":"d_0001","type":"flood","level":"danger","state":"Kelantan","district":"Pasir Mas","source_refs":["s_jps_KEL_2026-12-05T02:00Z"],
 "confidence":0.9,"starts_at":"2026-12-05T02:00:00Z","expires_at":"2026-12-05T08:00:00Z",
 "summary_ms":"Sg. Kelantan di Pasir Mas melepasi paras bahaya","summary_en":"Kelantan River at Pasir Mas above danger level","created_by":"jps-rule"}
```

Proposal:

```json
{"order_id":"o_01934","disruption_ids":["d_0001"],"action":"hold_at_hub","reason_code":"flood_danger_hold",
 "reason_ms":"Daerah penghantaran pada paras bahaya","reason_en":"Destination district at danger level","promise_date":"2026-12-07",
 "needs_buyer_reply":true,"playbook_id":"flood","playbook_version":1}
```

## Appendix B: action menu

| Action | Changes | Needs | Never |
|---|---|---|---|
| `deliver_as_normal` | nothing (a held order returns to its status before the hold) | none | |
| `hold_at_hub` | status `held`; at `warning`, `awaiting_buyer` while its question is open; promise date | promise within limits | |
| `redirect_pickup_point` | status `redirected`, pickup point | configured point in district | |
| `redirect_new_address` | status `redirected`, address | buyer-confirmed place, same district | |
| `escalate` | status `escalated`, queue item | reason | money is decided only here, by a human |
