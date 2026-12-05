# U12: the pitch deck as a page of the app (upgrade card, one lane from `main`, 40 minutes)

This is an upgrade card, written on the day after the product ran end to end. It follows `AGENTS.md` like every card. It adds
new files only. The demo path of `PRD.md` section 17 works exactly as before, and
no existing test changes its expectation.
This card file arrives untracked in `cards/`: commit it as it is before anything else.

Goal: the team presents from the product, and the slides are part of it. `/deck` is ten slides in the product's own design,
in English and Malay, and every figure on a slide is read from the same files and the same database the desk reads, at the
moment the page is opened. It prints to a PDF with one slide on each page.

Read `DESIGN.md` (Direction, Tokens, Type, Layout, Never, Presenter stage), `app/stage/page.tsx`, `app/stage/stage.css`,
`app/stage/use-stage.ts` and `app/sources/page.tsx` (a page that reads on each request), `components/floor/tape.tsx`,
`src/built/runs.ts` and `app/api/public/qr/route.ts`.

Deliver:
1. `config/deck.json`, the facts a slide prints that are not in the repository, each with its source:
   `{ "dataset": { "url": "https://huggingface.co/datasets/sasateguh/flood-signals-my", "openings_with_evacuees": 22,
   "gauge_warned_first": 11 }, "event": "Sea x OpenAI Regional Codex Hackathon Malaysia" }`. The two counts are the ones the
   published dataset card prints: openings of flood relief centres with evacuees, and those where a gauge in the district
   had reached warning or danger in the 72 hours before. The repository address is `code_url` of `config/dataset.json`; the
   demo address is `url` of `config/site.json` when that file exists.
2. `src/deck/facts.ts`, two functions:
   - `deckFiles(root = process.cwd())` reads only files under `root`, with its own small reader (`readFile` with the
     `turbopackIgnore` comment as `src/built/runs.ts` does, `JSON.parse` in try and catch, Zod `safeParse`): a file that is
     absent or does not parse gives `undefined` for its part and never throws. It returns `{ replay: { agent?,
     deliver_anyway?, hold_all? }` (each `{ failed, left }` from `failed_attempts` and `held_at_end` of
     `replay/window-2026-11-17-<policy>.json`), `sensitivity: { half?, high? }` (`avoided` at `factor` 0.5 and 1.5 of
     `replay/window-2026-11-17-sensitivity.json`), `playbooks?` (entries with `enabled` true in `config/playbooks.json`),
     `actions?` (the `menu` of `config/actions.json`), `runs?` (`{ runs, cards }` from the totals that
     `loadRuns(join(root, "data", "codex-runs.json"))` gives, only when it holds a run), `deck?` (`config/deck.json`),
     `repository?`, `demoUrl?` and `publicUrl?` (the trimmed content of the file `config/public.json` names in `url_file`,
     when it is an http or https address) `}`.
   - `deckFacts()` opens the database (`openDb()`, closed in `finally`, as `app/stage/page.tsx` does), calls
     `deskHeadline(db)` with no hour and returns `{ ...(await deckFiles()), desk: { districts, orders, asked, held } }`, with
     `districts` its `.districts`, `orders` its `.orders`, `asked` its `.responses[0]` and `held` its `.responses[1]`. Only
     `deckFiles` is tested.
   A sentence or figure whose fact is missing is not printed, and the slide still stands. Do not import from
   `src/playbooks/` yourself; what `deskHeadline` imports is fine.
3. `/deck`: ten slides stacked down the page, each `min-height: 100dvh` on the floor colour, the document itself
   scrolling with `html:has(.deck) { scroll-snap-type: y mandatory }` (no slide container with its own `overflow`). The
   slides are rendered on the server after `await connection()` inside a `<Suspense>` child. `app/deck/deck-nav.tsx` (`"use
   client"`) takes the slide to open on (from `?slide=4`, read in the Suspense child, kept between 1 and 10), scrolls to it
   with `scrollIntoView({ behavior: "instant" })`, handles the keys (arrow right, Page Down and Space: next; arrow left and
   Page Up: back; with `preventDefault` and the guard that `useStageKeys` in `app/stage/use-stage.ts` uses), and draws a
   small counter in mono at the foot ("4 / 10").
   Each slide is: the headline as the floor's tape (import `Tape` from `components/floor/tape.tsx`, size `hero`; do not copy
   or restyle the component), with the part between `<b>` and `</b>` as its stressed part, split as `app/sources/page.tsx`
   splits its title; under it at most four lines in the grammar of the till roll, split by floor rules, 28 px at 1280 px
   wide; and where the slide has figures, each figure in Barlow Condensed 800 with tabular numerals at 72 px or larger, on
   a till-roll line with its words beside it at 28 px: no box, border, fill or tile around a figure. Mono is only for
   addresses and the counter. Ink on the floor and the paper. Nothing from the Never list: no step cards, no card inside a
   card, no icon, no gradient, no eyebrow above the headline, and no vermilion beyond what the tape itself draws.
   In `app/deck/deck.css`: no app header (`body:has(.deck) > .desk-header { display: none; }`, as `app/stage/stage.css`
   does for the stage); at 641 px and wider `.deck .floor-tape { font-size: min(72px, calc((100vw - 160px) / (0.48 *
   var(--tape-fit)))); white-space: nowrap; }` with `--desk-margin` on the slide set to its left padding, so every headline
   stays on one line; at 640 px and narrower the tape wraps, lines are 18 px, figures 44 px, a slide grows instead of
   clipping, and nothing scrolls sideways at 390 px.
4. The slides, keys in `locales/en/deck.json` and `locales/ms/deck.json` (keys flat and written in full, as in
   `locales/en/feeds.json`). English first, Malay after the slash:
   - 1 `deck.1.title` "Redah. <b>It holds the parcel first, then asks the buyer.</b>" / "Redah. <b>Tahan bungkusan dahulu,
     kemudian tanya pembeli.</b>"; `deck.1.a` "A disruption desk for parcel delivery." / "Meja gangguan untuk penghantaran
     bungkusan."; `deck.1.b` "Team Redah. {event}, 5 December 2026." / "Pasukan Redah. {event}, 5 Disember 2026."
   - 2 `deck.2.title` "A flood closes the road. <b>The parcel still goes out.</b>" / "Banjir menutup jalan. <b>Bungkusan
     tetap keluar.</b>"; `deck.2.a` "The rider arrives at a house nobody is in. The attempt fails, the parcel comes back,
     and the seller takes the complaint." / "Rider tiba di rumah yang kosong. Cubaan gagal, bungkusan berpatah balik, dan
     penjual menerima aduan."; `deck.2.b` "In under three weeks, districts opened flood relief centres {openings} times. A
     river gauge had warned first in {gauge_warned_first}." / "Dalam masa kurang tiga minggu, daerah membuka pusat
     pemindahan banjir {openings} kali. Tolok sungai memberi amaran dahulu dalam {gauge_warned_first} sahaja."; (`{openings}` is
     `openings_with_evacuees`); `deck.2.c` in faint ink: "Source: flood-signals-my, an open dataset built today by a script Codex wrote, from a month of hourly
     official readings." / "Sumber: flood-signals-my, dataset terbuka yang dibina hari ini oleh skrip tulisan Codex,
     daripada sebulan bacaan rasmi setiap jam."
   - 3 `deck.3.title` "The desk reads official signals. <b>Then it acts on each parcel.</b>" / "Meja membaca isyarat rasmi.
     <b>Kemudian bertindak atas setiap bungkusan.</b>"; figures from the desk's headline with the words `deck.3.districts`
     "districts under an official warning" / "daerah di bawah amaran rasmi", `deck.3.orders` "parcels at risk" / "bungkusan
     berisiko", `deck.3.asked` "waiting for the buyer's answer" / "menunggu jawapan pembeli", `deck.3.held` "held at the
     hub" / "ditahan di hab";
     `deck.3.a` "It reads river gauges, weather warnings, relief centres that opened, and notices a person pastes." / "Ia
     membaca tolok sungai, amaran cuaca, pusat pemindahan yang dibuka, dan notis yang ditampal."; `deck.3.b` "It asks the
     buyer in Malay or English, by message or by a live call. The buyer answers by text or by voice note." / "Ia bertanya
     kepada pembeli dalam bahasa Melayu atau Inggeris, melalui mesej atau panggilan langsung. Pembeli menjawab dengan teks
     atau nota suara."
   - 4 `deck.4.title` "A new kind of disruption. <b>Codex writes the rule. A person approves it.</b>" / "Gangguan jenis
     baharu. <b>Codex menulis peraturan. Manusia meluluskannya.</b>"; `deck.4.a` "A road-closure notice is pasted, and the
     desk has no playbook for it." / "Notis penutupan jalan ditampal, dan meja tiada playbook untuknya."; `deck.4.b` "Codex
     writes one as code, with its tests, and the tests run." / "Codex menulisnya sebagai kod, bersama ujiannya, dan ujian
     itu dijalankan."; `deck.4.c` "A person reads the code and presses Approve. The team's acceptance tests run first; only
     when they pass does the rule touch a parcel." / "Seorang manusia membaca kod itu dan menekan Luluskan. Ujian penerimaan
     pasukan dijalankan dahulu; hanya selepas lulus barulah peraturan itu menyentuh bungkusan."; figure: the number of enabled playbooks with `deck.4.playbooks` "playbooks enabled on this desk now" /
     "playbook aktif di meja ini sekarang".
   - 5 `deck.5.title` "What it can never do. <b>The menu is fixed.</b>" / "Apa yang ia tidak boleh buat. <b>Menunya
     tetap.</b>"; `deck.5.a` "{n} actions and no others: {actions}." / "{n} tindakan sahaja: {actions}.", filled from the
     `menu` of `config/actions.json` through the product's own words `t("action.<id>")`, in lower case, joined by commas; `deck.5.b` "Money is decided by a person, never by
     the desk." / "Wang diputuskan oleh manusia, bukan oleh meja."; `deck.5.c` "The model reads a notice and sorts a reply.
     It never chooses an action." / "Model membaca notis dan mengelaskan balasan. Ia tidak memilih tindakan."; `deck.5.d`
     "Every action leaves an audit entry: the disruption behind it, the playbook, the guard's result and who acted." /
     "Setiap tindakan meninggalkan entri audit: gangguan di sebaliknya, playbook, keputusan pengawal dan siapa yang
     bertindak."
   - 6 `deck.6.title` "One recorded flood, three policies. <b>What each one costs.</b>" / "Satu banjir yang dirakam, tiga
     polisi. <b>Kos setiap satu.</b>"; three rows, each the policy's name (`deck.6.agent` "Redah", `deck.6.deliver` "Deliver
     anyway" / "Hantar juga", `deck.6.hold` "Hold everything" / "Tahan semua") with its two figures and the words
     `deck.6.failed` "failed delivery attempts" / "cubaan penghantaran gagal" and `deck.6.left` "parcels still at the hub"
     / "bungkusan masih di hab"; `deck.6.sens` "At half the assumed failure rates Redah avoids {half} failed attempts
     against delivering anyway; at one and a half times, {high}." / "Pada separuh kadar gagal yang diandaikan, Redah
     mengelak {half} cubaan gagal berbanding hantar juga; pada satu setengah kali, {high}."; `deck.6.note` in faint ink: "A
     simulation: recorded public signals, synthetic orders and a simulated courier. These are not measured deliveries." /
     "Simulasi: isyarat awam yang dirakam, pesanan sintetik dan kurier simulasi. Ini bukan penghantaran yang diukur."
   - 7 `deck.7.title` "Built today. <b>Codex wrote every line of code.</b>" / "Dibina hari ini. <b>Codex menulis setiap
     baris kod.</b>"; `deck.7.a` "The team lead set the direction, the scope and the demo." / "Ketua pasukan menetapkan
     arah, skop dan demo."; `deck.7.b` "Codex worked through task cards in parallel lanes. Every card passed a gate before
     it was merged, and Codex wrote the gate." / "Codex menyiapkan kad tugas dalam lorong selari. Setiap kad melepasi
     gerbang sebelum digabung, dan Codex menulis gerbang itu."; `deck.7.c` "Codex also runs inside the product: the
     playbook compiler uses the Codex SDK." / "Codex juga berjalan di dalam produk: pengkompil playbook memakai Codex
     SDK."; figures, only when the totals hold a run: `deck.7.runs` "Codex runs" / "larian Codex" and `deck.7.cards` "task
     cards" / "kad tugas".
   - 8 `deck.8.title` "Open data. <b>Anyone can check the count.</b>" / "Data terbuka. <b>Sesiapa boleh menyemak
     kiraannya.</b>"; `deck.8.a` "flood-signals-my: one month of hourly official flood signals in Malaysia, by district." /
     "flood-signals-my: sebulan isyarat banjir rasmi Malaysia setiap jam, mengikut daerah."; `deck.8.b` "Built today by a
     script Codex wrote. The readings are the agencies' own." / "Dibina hari ini oleh skrip tulisan Codex. Bacaan itu milik
     agensi."; then the dataset address in mono.
   - 9 `deck.9.title` "Try it on your phone. <b>Be the buyer.</b>" / "Cuba di telefon anda. <b>Jadilah pembeli.</b>";
     the picture `/api/public/qr` at 320 px, drawn only when `publicUrl` exists, as a plain `<img>` in a client component
     that removes itself on `onError` (the pattern of the buyer's code in `app/stage/devices.tsx`); `deck.9.a` "Scan, answer the desk's
     question, and watch your parcel move on the big screen." / "Imbas, jawab soalan meja, dan lihat bungkusan anda
     bergerak di skrin besar."; then, in mono, the demo address when there is one, and the repository address.
   - 10 `deck.10.title` "Team Redah. <b>Thank you.</b>" / "Pasukan Redah. <b>Terima kasih.</b>"; `deck.10.a` "Three
     members, Malaysia." / "Tiga ahli, Malaysia."; `deck.10.b` "Next: one hub, real orders, one monsoon, with the desk
     running beside the people who decide today." / "Seterusnya: satu hab, pesanan sebenar, satu musim tengkujuh, dengan
     meja berjalan di sisi orang yang membuat keputusan hari ini."
5. Print, in `deck.css` under `@media print`: `@page { size: 1280px 720px; margin: 0 }`; `.deck-slide { width: 1280px;
   height: 720px; min-height: 0; overflow: hidden; break-inside: avoid; break-after: page }`, the last slide `break-after:
   auto`; scroll snap off; `.deck .floor-tape { animation: none }` (as `app/exercise/exercise.css` does); backgrounds
   printed; no counter.
6. Check by eye on port 3121 after `npm run demo-reset` (`timeout 600 npx next dev -p 3121`; if the port is busy, print
   `PORT BUSY 3121` and stop). With one Playwright script, `shots/u12-deck.mjs` (an `.mjs` file with `import`: ESLint reads
   that folder and rejects `require()`): at 1280 by 720, one picture of each slide (`shots/u12-deck-01.png` to `-10.png`,
   through `?slide=n`, waiting 900 ms after each load: the tape slides in), slides 1 to 3 again with the cookie
   `redah_locale` set to `ms`, and `page.pdf({ path: "shots/redah-deck.pdf", preferCSSPageSize: true, printBackground: true
   })`. Open the pictures with your image viewer: no text is cut or runs off a slide, every headline is on one line inside
   its tape, slide 3 shows four figures that equal the desk after the reset, slide 6 shows 115, 163 and 68 failed attempts
   and 0, 0 and 665 parcels left as the three files hold today, the Malay slides hold no English sentence (names, addresses
   and the word Codex are not sentences), and the PDF has ten pages. Never run `npx playwright install`.

Done when: `npm run gate -- U12` prints `GREEN`, and in tests that write no figure of a tracked file as a literal:
`deckFiles()` on the repository returns the numbers the four replay files hold (the test reads the files and compares);
`deckFiles` on a folder that does not exist resolves with `replay` and `sensitivity` empty and the other parts `undefined`;
on a folder the test makes with one summary that is not JSON it still resolves (the folder is removed afterwards); and the
two locale files hold the same keys.

If time runs short, leave out in this order and say so in your last message: the Malay pictures; looking at all ten
pictures (look at 1, 3, 4, 6 and 9); the PDF file (keep the print rules); the figures of slide 7. The ten slides and the
test are not optional.

Out of scope: the stage, the desk, the landing page; the public guard (`/deck` answers 404 on the guarded phone link and
is presented from the laptop); any picture or logo file; speaker notes; animation.

Files you own: `app/deck/**`, `src/deck/**`, `config/deck.json`, `locales/ms/deck.json`, `locales/en/deck.json`,
`tests/deck/**`, `decisions/U12.md`. Do not touch anything else, in particular `package.json` and the lockfile.
Test files that must exist when you finish (`npm test` lists them): `tests/deck/facts.test.ts`.
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
