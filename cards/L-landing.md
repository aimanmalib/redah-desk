# L: landing page (Codex CLI on the director's laptop, after T4 round 2 and T7 are merged, 35 minutes)

Goal: the first page anyone opens (a judge from the repository link, the Top 5 stage) says in ten seconds what Redah does, shows
live numbers from the running desk, and leads to the stage and the desk.

Read `PRD.md` sections 1, 2, 10 and 12, `DESIGN.md` and the `README.md` of the repository.

Deliver:
1. `/`, laid out as `DESIGN.md` (Landing) says. The hero text is written exactly so (in practice Codex wrote a slogan of its
   own), and nothing sits above the line (no eyebrow, kicker or tag): the line `landing.hero`, which holds one line break and
   one stressed phrase ("Setiap bungkusan dapat <b>keputusannya sendiri</b>" then "ketika sungai naik." / "Every parcel gets
   <b>its own decision</b>" then "while the river rises."), drawn as two strips of T4's tape (`<Tape size="hero">`), one for
   each line, each starting at the left edge of the page (outside the page's side margins, as on `/ops`; a practice build put
   the hero in a padded box and the tape lost its edge), with the phrase in vermilion; at 641 px and wider the type is 84 px or,
   when the longer line would not fit, the largest size at which it fits the page width less 110 px (a line of n characters in
   Barlow Condensed capitals is about 0.44 × n × the font size wide), and on a phone it is 34 px and a strip may wrap; and the
   sentence `landing.sub` ("Dibina untuk meja penghantaran sebuah marketplace. Redah membaca isyarat banjir rasmi, bertanya
   pembeli dahulu, dan menulis peraturan baharu sebagai kod yang diuji." / "Built for a marketplace's delivery desk. Redah reads
   official flood signals, asks the buyer first, and writes new rules as tested code."); the data-mode label (recorded or live,
   synthetic orders); two buttons: "Open the stage" (`/stage`, the yellow one) and "Open the desk" (`/ops`), both left out on a public request (card Q's guard sets the request
   header `x-redah-public: 1`; those pages answer 404 there). When the file
   `.data/public-url.txt` exists (the director's tunnel writes it; card Q), the page also shows, at 641 px and wider, the image
   `/api/public/qr` (160 px, hidden by its `onError` while that route answers 404) with `landing.try` under it ("Cuba di telefon
   anda: imbas dan jawab panggilan." / "Try it on your phone: scan and take the call."), and on a phone a third button
   `landing.try_button` ("Cuba sendiri" / "Try it yourself") to `/try`; without the file none of the three is drawn. Beside the sentence
   and the buttons (`DESIGN.md`, Landing) the proof, two numbers from T7's `/api/replay/latest`: the `agent` object's
   `avoided_vs_deliver_anyway` over `landing.stat.avoided` ("daripada {total} cubaan hantar gagal dielakkan" / "of {total}
   failed delivery attempts avoided", where `{total}` is the `deliver_anyway` object's `failed_attempts`) and its
   `resolved_without_human_share` as a whole percentage over `landing.stat.resolved` ("pesanan terjejas selesai tanpa pegawai" /
   "of affected orders resolved without a person"), and under them the line `landing.sim` ("Daripada main semula tetingkap
   banjir yang dirakam: satu simulasi, dengan kadar gagal kurier yang dinyatakan dalam config." / "From our replay of the
   recorded flood window: a simulation, with the courier failure rates stated in the config."); without a replay file each
   number reads `landing.none` ("Belum ada" / "None yet") in faint ink instead of a large 0. Then, across the page under the
   small title `landing.live` ("Terus dari meja" / "Straight from the desk"), the desk's own floor: import T4's `belt.tsx` and
   `lanes.tsx` from `components/floor/` and the view-model function `floorLanes` from where T4 put it, and never copy or redraw
   them; each lane links to the desk. Under the floor two columns. Left, under `landing.how` ("Cara satu bungkusan diputuskan" /
   "How one parcel is decided"), the five steps as a list, each a label and one sentence written exactly so, with no numbers, no
   icon tiles and no cards: Isyarat / Signals, "Tolok JPS, pusat pemindahan JKM dan amaran MetMalaysia, dibaca setiap 15 minit." /
   "JPS gauges, JKM relief centres and MetMalaysia warnings, read every 15 minutes."; Playbook, "Kod yang diuji memilih satu tindakan
   daripada menu tetap." / "Tested code picks one action from a fixed menu."; Pengawal / Guard, "Setiap tindakan disemak sebelum
   dijalankan." / "Every action is checked before it is applied."; Pembeli / Buyer, "Ditanya dahulu, dalam bahasa Melayu atau
   Inggeris, dengan teks atau suara." / "Asked first, in Malay or English, by text or by voice."; Audit, "Setiap langkah
   menyimpan buktinya dan siapa yang memutuskannya." / "Each step keeps its evidence and who decided it.". Right: the latest
   compile run as a short till roll with T4's stamp inside the roll's paper, in its bottom right corner (`ops.stamp.approved`
   once the playbook is approved, `ops.stamp.tested` before that) (the bulletin's type in its title, then the playbook file
   written, the tests passed, the team tests passed and who enabled it, from T6's `compile_runs` and, for who enabled it, the registry entry's
   `approved_by` in `config/playbooks.json`); with no run yet, one line in
   faint ink.
2. No marketing claims that the running product does not show; every number on the page comes from the database or the replay file,
   or is left out.
3. Text in `locales/ms/landing.json` and `locales/en/landing.json`; the header and the locale toggle as on every page.
4. Visual check: as T4 item 9 but on port 3103 (`timeout 300 npx next dev -p 3103`, which stops itself after five minutes; T4
   repeats its own check on 3101 at 14:00, while this card runs), for `/` at 1,440 × 900 and iPhone 13, the phone shot with
   `--full-page` (practice: the first screen alone hid step numbers printed over the step titles further down). The desktop shot
   shows the two strips of tape, the sentence, both buttons, the two numbers beside them and the belt of the floor without
   scrolling, with the tape in Barlow Condensed; the strips and the belt touch the left edge of the screenshot, and on the full
   page the roll's stamp stands inside the roll.

Done when: `npm run gate -- L` prints `GREEN`; `/` shows the desk's floor and the two numbers as the replay file gives them; the
hero text and the five step sentences equal the strings above in both locales; both buttons work.

Out of scope: sign-up, pricing, analytics.

Files you own: `app/page.tsx`, `app/(landing)/**`, `src/landing/**`, `locales/*/landing.json`, `tests/landing/**`, `decisions/L.md`.
Test files that must exist when you finish (`npm test` lists them): `tests/landing/counts.test.ts` (the two numbers and
`{total}` equal a replay summary written inside the test, and read `landing.none` without one; the hero keys and the five step
sentences exist in both locales with the text above).
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
