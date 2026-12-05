# U7: which official feeds the desk reads (upgrade card, one lane from `main`, 15 minutes)

This is an upgrade card, written on the day after the product ran end to end. It follows `AGENTS.md` like every card. It adds
new files only and edits no file of another card. The demo path of `PRD.md` section 17 works exactly as before, and no existing test changes its expectation.
This card file arrives untracked in `cards/`: commit it as it is before anything else.

Goal: the national disaster portal of NADMA (`portalbencana.nadma.gov.my`, menu "Agensi Teknikal", read on 5 December 2026)
links eleven feeds from the technical agencies. One page lists them in the portal's own groups and says, for each, what the
desk does with it today: reads it, takes it from a pasted notice, or does not read it yet. The desk claims nothing about a
feed it does not read.

Read `PRD.md` sections 4, 7 and 11, `config/sources.json` and `DESIGN.md` (Layout, Type, Never).

Deliver:
1. `config/feeds.json`, written exactly with these eleven entries in this order, each with `group`, `agency`, `name_ms`,
   `name_en`, `url` and `status` (`reads`, `notice` or `not_yet`); the one `notice` entry also carries `playbook`, the id of
   the playbook that handles it (`road-closure`):
   - `weather`, MetMalaysia, "Gempa Bumi/Tsunami", "Earthquake and tsunami", `https://www.met.gov.my/data/IWR31004.html`,
     `not_yet`;
   - `weather`, MetMalaysia, "Angin Kencang & Laut Bergelora", "Strong winds and rough seas",
     `https://www.met.gov.my/data/AmaranAnginKencangLaut.jpg`, `not_yet`;
   - `weather`, MetMalaysia, "Ribut Petir", "Thunderstorms", `https://www.met.gov.my/data/AmaranRibutPetir.jpg`, `reads`;
   - `weather`, MetMalaysia, "Hujan Lebat Berterusan", "Continuous heavy rain",
     `https://www.met.gov.my/data/AmaranHujanLebat.jpg`, `reads`;
   - `weather`, MetMalaysia, "Siklon Tropika", "Tropical cyclones", `https://www.met.gov.my/data/IWR30003.html`, `not_yet`;
   - `flood`, JPS, "Info Banjir", "Flood information (river gauges)", `https://publicinfobanjir.water.gov.my/main`, `reads`;
   - `flood`, JPS, "Info Kemarau", "Drought information", `http://infokemarau.water.gov.my/drought_monitor.cfm`, `not_yet`;
   - `air`, "Jabatan Alam Sekitar", "Bacaan Indeks Pencemaran Udara (IPU)", "Air pollutant index (haze)",
     `https://eqms.doe.gov.my/APIMS/main`, `not_yet`;
   - `roads`, JKR, "Info Jalan", "Road closures", `https://bencana.jkr.gov.my/`, `notice`, `playbook` "road-closure";
   - `tides`, JUPEM, "Fenomena Air Pasang", "High tides", `https://mytidenet.jupem.gov.my/#/`, `not_yet`;
   - `relief`, JKM, "Info Bencana dan Pusat Pemindahan", "Disasters and relief centres",
     `https://infobencanajkmv2.jkm.gov.my/landing/`, `reads`.
   The file is read on each request, never imported at build time.
2. `src/feeds/list.ts`: `feedRows(feeds, registry)` returns the rows grouped in that order with their status, and for a
   `notice` entry whether its playbook is enabled. Decide that from the registry file alone: `config/playbooks.json` holds an
   entry whose `id` is the entry's `playbook` and whose `enabled` is true. Read the registry as JSON on each request and
   import no playbook module and nothing that imports one: the app the judges see is built, and a built server cannot load a
   playbook that was compiled after the build (`PRD.md` section 11). The counts of the lead are computed from the rows, never
   typed.
3. `/sources`: the tape headline `feeds.title` ("Official feeds. <b>What the desk reads.</b>" / "Suapan rasmi. <b>Apa yang
   meja baca.</b>", T4's `tape.tsx`, never redrawn), then the lead `feeds.lead` at 16 px, written exactly so: "NADMA's
   national disaster portal links these feeds from the technical agencies (read on 5 December 2026). The desk reads {reads}
   of them, takes {notice} from a pasted notice, and does not read {not_yet} yet." / "Portal bencana kebangsaan NADMA memaut
   suapan ini daripada agensi teknikal (dibaca pada 5 Disember 2026). Meja membaca {reads} daripadanya, mengambil {notice}
   daripada notis yang ditampal, dan belum membaca {not_yet}." Then one list in the grammar of the till roll, rows split by
   floor rules and grouped under condensed labels (`feeds.group.weather` "Weather" / "Cuaca", `feeds.group.flood` "Flood and
   drought" / "Banjir dan kemarau", `feeds.group.air` "Air pollution" / "Pencemaran udara", `feeds.group.roads` "Road
   closures" / "Penutupan jalan", `feeds.group.tides` "Tides" / "Air pasang", `feeds.group.relief` "Relief centres" / "Pusat
   pemindahan"): each row the agency in condensed 800 (as the signals sheet prints a source's short name), the feed's name in the page's
   language as a link to its `url` (opened in a new
   tab, `rel="noreferrer"`), and its status as words, never as a colour alone: `feeds.status.reads` ("The desk reads it" /
   "Meja membacanya"), `feeds.status.not_yet` ("Not read yet" / "Belum dibaca"), and for `notice` either
   `feeds.status.notice_on` ("From a pasted notice; its playbook was written by Codex and approved today" / "Daripada notis
   yang ditampal; playbooknya ditulis Codex dan diluluskan hari ini") or `feeds.status.notice_off` ("From a pasted notice; no
   playbook yet" / "Daripada notis yang ditampal; belum ada playbook"). Under the list the line `feeds.note` in faint ink:
   "Weather warnings are read through the open data service of data.gov.my. A feed the desk does not read changes no parcel."
   / "Amaran cuaca dibaca melalui perkhidmatan data terbuka data.gov.my. Suapan yang belum dibaca tidak mengubah mana-mana
   bungkusan." Ink on the page's paper; below the tape no vermilion, no new colour, no icon, no card.
4. The page reads both files on each request, after `await connection()` inside a `<Suspense>` child, so on the next load
   after an approval the road-closure row says so, and it goes back after `npm run demo-reset`. Framed (`embed=1`): no header
   and no tape.
5. Visual check on port 3117 (`timeout 300 npx next dev -p 3117`; if the port is busy, print `PORT BUSY 3117` and stop):
   `npx playwright screenshot --viewport-size=1440,900 --full-page http://127.0.0.1:3117/sources shots/u7-sources.png` and the
   same with `--device="iPhone 13" --full-page` into `shots/u7-sources-iphone.png`; then, with a short Playwright script in
   `shots/`, one shot with the cookie `redah_locale` set to `ms` (`shots/u7-sources-ms.png`). Open them with your image viewer:
   eleven rows in six groups, each status readable as words, the lead's three counts equal the rows (4, 1 and 6 as shipped),
   the Malay shot holds no English sentence, and on the phone no row runs off the right edge. Never run `npx playwright install`.

Done when: `npm run gate -- U7` prints `GREEN`; `feedRows` on a list written inside the test gives its rows grouped in order
with the counts by status computed by hand, and its `notice` row is enabled with a registry that holds the playbook enabled,
and not enabled with the playbook disabled or absent; the shipped `config/feeds.json` parses and holds eleven entries;
`/sources` renders in both locales.

Out of scope: reading any of these feeds (the desk's signals stay as cards T1 and T7 built them), the desk, the stage, the
landing page.

Files you own: `app/sources/**`, `src/feeds/**`, `config/feeds.json`, `locales/ms/feeds.json`, `locales/en/feeds.json`,
`tests/feeds/**`, `decisions/U7.md`. Do not touch anything else, in particular `package.json`, the lockfile,
`config/playbooks.json` and other cards' folders.
Test files that must exist when you finish (`npm test` lists them): `tests/feeds/list.test.ts`.
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
