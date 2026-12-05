# U8: export the recorded signals as an open dataset (upgrade card, one lane from `main`, 30 minutes)

This is an upgrade card, written on the day after the product ran end to end. It follows `AGENTS.md` like every card. It adds
new files only and edits no file of another card. The demo path of `PRD.md` section 17 works exactly as before, and no
existing test changes its expectation. This card file arrives untracked in `cards/`, and a text file arrives untracked as
`data/dataset/card.template.md`: commit both as they are before anything else.

Goal: the team recorded the official pages every hour for a month (JPS water levels for 15 state codes, the JKM relief-centre
page, MetMalaysia warnings). One command turns that folder into district-level tables and a dataset card with every count
computed, ready to publish. It answers one question with counts: when a district opens flood relief centres, had a river
gauge in that district reached warning first?

This card is complete in itself: it states every rule the export needs, so the export has its own small readers under
`src/dataset/` and imports nothing from `src/signals/` or `src/replay/` (the desk's parser keeps only rows that have a station
id, and one row in thirteen of these pages has none; the dataset keeps every row). Stating a rule here is not copying one.

Read `PRD.md` section 4 (the sources and their columns), `data/fixtures/README.md`, the recorded pages in `data/fixtures/`
and `data/dataset/card.template.md`.

Deliver:
1. `config/dataset.json`: `absent_hours` (24), `min_readings` (18), `windows_hours` (`[24, 72]`), `peak_hours` (72),
   `follow_hours` (72), `lead_hours` (1), `after_hours` (24), `fresh_hours` (6), `district_aliases` (`{ "Shah Alam":
   "Petaling" }`: a JKM name that JPS lists under another district) and `code_url` (an empty string; the director writes the
   repository's address before publishing).
2. `scripts/export-dataset.ts`, run as `npx tsx scripts/export-dataset.ts --snapshot <dir> --out <dir> [--until <time>]` (no
   `package.json` change; the work is wrapped in `main().catch(...)`). It reads no network, no database and no clock, and it
   writes only under `--out`. `<dir>` holds one folder per reading, `<YYYY-MM-DD>/<HHMM>/`, named by the recording time in
   UTC; the Malaysia time of a reading is that time plus eight hours, and every folder is one reading, also when two fall in
   one clock hour. A folder holds `jps-<STATE>.html.gz` (15 state codes), `jkm-pps.html.gz` (present from 17 November) and
   `met-warning.json.gz`; a file may also be there without `.gz`, and any other file is ignored. `--until` is a Malaysia time
   (`2026-12-05T10:14`): readings after it are left out, so a second run gives the same bytes. Work reading by reading and
   keep only what the tables need in memory (about 10,700 JPS pages); print one progress line every 50 readings. Unpack with
   `node:zlib`, read HTML with `cheerio`, and write CSV by hand with every field quoted as RFC 4180 says.
3. JPS pages (`src/dataset/`): a table row is a station when its first cell is a whole number and it has at least 12 cells:
   number, station id (may be empty), station name, district, main basin, sub basin, last updated (`DD/MM/YYYY HH:MM`,
   Malaysia time), water level, then the thresholds normal, alert, warning and danger. A station's reading counts at a
   reading hour when the water level is a number above -9000 (the page prints -9999 for none), the warning and danger
   thresholds are both numbers above 0 (the page prints `-` for none), and the reading hour is not later than `fresh_hours`
   after "last updated". Its level is then `danger` at or above the danger threshold, `warning` at or above the warning
   threshold, `watch` at or above an alert threshold that is above 0, and otherwise `normal`. A district is named as the page
   names it. Its level at a reading is the highest among its stations whose reading counts; with stations but none that
   counts it is `tiada`. A district gets a row only at readings whose page for its state was recorded; nothing is carried
   forward from an earlier reading. Relief centres and weather warnings never raise this level.
4. JKM page: the statistics table is the one whose header row has the cell `BENCANA`; its rows are disaster type, state,
   district, centres, families, evacuees, capacity, with numbers that may carry a thousands comma. The row `JUMLAH` is the
   page's total and never a district. A page without that table is a reading that did not happen, never a reading with no
   centre. A JKM reading is dated by its folder; the page's own update time is not used. A JKM district is matched to a JPS
   district after `district_aliases` is applied, by name without regard to case, commas or repeated spaces (the page prints
   `KUALA NERUS` in capitals, and "Larut, Matang dan Selama" with a comma). A JKM district with no JPS district of that name is never dropped: it keeps
   its rows under its JKM name, with 0 stations and the level `tiada`.
5. The tables, written under `<out>/data/` with a header row and these columns in this order:
   - `daerah_jam.csv`, one row for each JPS district at each reading: `snapshot_myt` (`YYYY-MM-DDTHH:MM`, Malaysia time),
     `negeri` (the JPS state code), `daerah`, `stesen` (station rows), `stesen_dikira` (stations whose reading counts),
     `aras_tolok` (`tiada`, `normal`, `watch`, `warning` or `danger`), `bil_watch`, `bil_warning`, `bil_danger`, `jkm_dibaca`
     (1 when a JKM reading exists for that folder), `pusat_banjir_dibuka` and `mangsa_banjir` (centres and evacuees of the
     rows of type `Banjir` matched to that district, 0 when none).
   - `episod.csv`, one row for each opening. A district opens at a JKM reading when it is listed under `Banjir` there, it is
     listed at no JKM reading from exactly `absent_hours` earlier (included) up to, not including, that reading, and at least
     `min_readings` JKM readings fall in that span. Columns: `daerah`, `negeri` (both as JKM names them, so the alias never
     shows here), `mula_dilihat_myt`, `pusat`, `mangsa_mula`, `mangsa_puncak_72j` (the most evacuees at any JKM reading from
     the opening to `peak_hours` after it, both ends included), `stesen_tolok_daerah` (station rows of the matched district at
     the opening's reading, or at the latest earlier reading that has its state's page; 0 when there is no matched district),
     then for each window of `windows_hours`, from that many hours before the opening up to and including it:
     `aras_tertinggi_<n>j` (the highest `aras_tolok` among the district's rows in the window; `tiada` when there is no matched
     district or no row) and `jam_awal_warning_<n>j` (hours, to one decimal, from the first row in the window at `warning` or
     `danger` to the opening; empty when there is none), and `aras_tertinggi_24j_selepas` (the highest in the `after_hours`
     from the opening, both ends included). A district whose span before its first listing holds fewer than `min_readings`
     readings is counted in the summary as already open at that listing and gets no row for it.
   - `mula_tolok.csv`, one row for each onset: a JPS district whose `aras_tolok` is `warning` or `danger` at a reading on or
     after the first JKM reading, with no row at `warning` or `danger` from exactly `absent_hours` earlier (included) up to,
     not including, that reading, and at least `min_readings` rows of that district in that span (a row at `tiada` counts as a
     row). Columns: `daerah`, `negeri` (the JPS state code), `mula_warning_myt`, `aras`, `pusat_banjir_dalam_72j` (1 when a JKM
     reading from `lead_hours` before the onset to `follow_hours` after it, both ends included, lists the district under
     `Banjir`), `jam_hingga_pusat` (hours from the onset to the first such reading, 0 when that reading is not later than the
     onset, empty when there is none) and `tetingkap_72j_lengkap` (1 when the last JKM reading is at least `follow_hours`
     after the onset).
   - `amaran_cuaca.csv`, from `met-warning.json` read as plain JSON (a list; each item has `warning_issue` with `issued`,
     `title_en`, `title_bm`, and `valid_from`, `valid_to`, `heading_en`, `text_en`, `text_bm`; null is written as empty): one
     row for each distinct item, distinct by issue time, title, validity and heading, sorted by issue time, with the columns
     `issued`, `title_en`, `title_bm`, `valid_from`, `valid_to`, `heading_en`, `text_en`, `text_bm`.
6. `<out>/data/ringkasan.json`, one object with exactly these keys: `dari`, `hingga`, `jkm_dari`, `jkm_hingga` (first and
   last JPS reading and first and last JKM reading, `YYYY-MM-DD HH:MM` in Malaysia time), `bacaan_jps` (folders with at least
   one JPS page), `bacaan_jkm` (JKM readings), `stesen_median` (the median number of station rows in a JPS reading),
   `bacaan_stesen` (station rows read in all), `amaran_cuaca` (rows of that table), `daerah` (different JPS districts in
   `daerah_jam.csv`), `baris_daerah_jam`, `sudah_dibuka`, `pembukaan_semua` (rows of `episod.csv`), `pembukaan` (those whose
   `mangsa_puncak_72j` is above 0), `daerah_pembukaan` (different districts among them), and for those openings by
   `aras_tertinggi_72j`: `p_warning` (`warning` or `danger`), `p_bawah` (`normal` or `watch`), `p_tiada_tolok` (`tiada`),
   `p_warning_24j` (`warning` or `danger` in `aras_tertinggi_24j`), `m_warning`, `m_bawah`, `m_tiada_tolok`, `m_jumlah` (the
   sums of `mangsa_puncak_72j` in those groups and in all), then `mula_tolok` (rows of that table), `mula_tolok_lengkap`
   (those with `tetingkap_72j_lengkap` 1) and `mula_tolok_diikuti` (of those, the ones with `pusat_banjir_dalam_72j` 1).
7. `<out>/README.md`, the dataset card: the text of `data/dataset/card.template.md` with each `{{key}}` replaced by the value
   of that key in `ringkasan.json` (a number with a thousands comma) and `{{code_url}}` by `config/dataset.json` `code_url`.
   A key the template names and the summary lacks stops the script with an error that names it. The script writes no
   sentence of its own into the card.
8. Tests, offline. Each test builds its folder in the layout of item 2 under the system's temporary directory from
   `data/fixtures/` (an hour folder `jps/2026-11-17T0714/` becomes `2026-11-17/0714/`) and removes it afterwards.
   `tests/dataset/tables.test.ts`, on the reading `2026-11-17/0714` with the pages of KEL, PRK and SEL, the recorded JKM page
   as its `jkm-pps.html` and `met-warning.json`: KEL has 35 station rows, 8 of them without a station id; Kerian (PRK) is
   `danger`; the -9999 reading in Hulu Selangor has no level; the JKM page gives 6 flood districts with 18 centres and 2,245
   evacuees and no district `JUMLAH`; "Larut, Matang dan Selama" is matched to the JPS district; a JKM row "Shah Alam" made
   in the test is matched to Petaling; a JKM row for a district no page names keeps its row with 0 stations and `tiada`; the
   five recorded weather items come back with a comma inside a quoted field intact.
   `tests/dataset/openings.test.ts`, on the 24 recorded hours `2026-11-16T1614` to `2026-11-17T1514` with the MLK page alone
   and JKM pages the test makes for each hour by rewriting the statistics rows of the recorded page: Alor Gajah's gauges
   are `normal` up to `2026-11-17T0814`, `watch` at `0914`, `warning` from `1014` and `danger` from `1314`, so `1014` is
   one row of `mula_tolok.csv`, with `tetingkap_72j_lengkap` 0; with Alor Gajah listed under `Banjir` at `1414` and `1514`
   only, it is one row of `episod.csv` (dated `1414`, none for `1514`) whose `aras_tertinggi_24j` is `danger` and whose
   `jam_awal_warning_24j` is 4.0, and the onset is followed with `jam_hingga_pusat` 4.0; a district listed from the first hour
   is counted as already open and gets no row; an hour whose JKM page lacks the table is not a reading. `tests/dataset/card.test.ts`: every `{{key}}` of the template is
   filled, a number carries its thousands comma, and a missing key is an error that names it.

Done when: `npm run gate -- U8` prints `GREEN`; the three test files pass; the script run twice on a test folder writes the
four tables, the summary and the card with the same bytes both times.

Out of scope: publishing anything, any network call, a station-level table (none is written), the raw pages, a filter for
sensor errors (readings are taken as the pages show them), the desk, the stage, the landing page.

Files you own: `scripts/export-dataset.ts`, `src/dataset/**`, `config/dataset.json`, `data/dataset/card.template.md`,
`tests/dataset/**`, `decisions/U8.md`. Do not touch anything else, in particular `package.json`, the lockfile and other cards'
folders. When time runs short, finish items 1 to 7 without `mula_tolok.csv` first (its three summary keys are then written as
0, and you say so in your last message), and add it last.
Test files that must exist when you finish (`npm test` lists them): `tests/dataset/tables.test.ts`, `tests/dataset/openings.test.ts`, `tests/dataset/card.test.ts`.
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
