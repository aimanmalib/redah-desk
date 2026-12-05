# P: presenter stage (Codex CLI on the director's laptop, after T4 round 2 and T5 are merged, 45 minutes)

Goal: the whole demo in one browser tab, each beat showing the actors it is about and nothing else: the ops desk, and beside it
the buyer's phone and the rider's phone, or the compiler view when Codex writes a rule; one headline a room can read from the
back, one caption for the beat, and one key (or Play) to move on. One person presents to every judge.

Read `PRD.md` sections 10 and 17 and `DESIGN.md` (Presenter stage, Motion, and the `/stage` sketch at its end).

Deliver:
1. `config/stage.json`: `autoplay_seconds` (default 25) and `beats`, an ordered list. Each beat has an `id`, a `rail` number
   (the step of the story rail it belongs to, 1 to 7: Signals, Decision, Buyer, Redirect, Person, New rule, Proof), an `ops`
   path (the desk frame), a `chat` path or `null` (the buyer's phone), a `rider` path or `null` (the rider's phone; it shows
   only while `config/rider.json` exists with `stage_phone` true, a file card H writes: that is `riderAvailable`, read by the
   page's server part on each request, and a missing file is `false`), a `side` path or `null` (the side column), `focus` (the phones the room should look at, from `buyer`
   and `rider`; it may be empty, and then the room watches the desk) and locale keys for its `headline`, its `caption` and a
   `status` for each phone it shows. A phone stands on the stage only on a beat that names its path (in practice a phone kept
   from an earlier beat showed a screen that contradicted the caption), and a beat that names a `side` names no phone:
   `loadBeats` refuses a beat with both. Beside `beats`, `personas`: for `buyer` and for `rider` a `name` and a `place` (values,
   written with the ids: the buyer's name is the name on the first order; the role word is locale text). A beat may carry its
   own `personas` entry for a phone that shows another person's page (beat 5 shows the second order's buyer); it holds for that
   beat only. Default beats (desk / buyer / rider / side): (1) `/ops` / `null` / `null` / `null`, rail 1 (the desk at full
   width, where the presenter plays the hours); (2) `/ops?order=<first order>` / `/chat/<first order>` / `/rider/<first order's
   district>?order=<first order>` / `null`, rail 2, focus buyer; (3) the same paths, rail 3, focus buyer; (4) the same paths,
   rail 4, focus rider; (5) `/ops?order=<second order>` / `/chat/<second order>` / `/rider/<second order's
   district>?order=<second order>` / `null`, rail 5, focus buyer; (6) `/ops?follow=bulletin` / `null` / `null` /
   `/ops?only=compiler`, rail 6; (7) the same paths as (6), rail 6 (the presenter presses Approve in the side column; on the
   floor beside it the replanned parcels drop into their lane, and the note of the newest one takes the bulletin sheet's place);
   (8) `/seller/<seller id>` / `null` / `null` / `null`, rail 7; (9) `/ops?panel=replay` / `null` / `null` / `null`, rail 7. Ids
   and districts are values in this file, never in code: the director writes the ones recorded at the 15:00 rehearsal and
   commits them, so no test may check which ids or districts these are (`AGENTS.md`, Recurring failures). One test checks
   instead that they agree, because a value miscopied at 15:00 shows another buyer's name over the phone or opens the rider's
   page in another district: `tests/stage/config.test.ts` reads `config/stage.json` as committed and seeds an in-memory database
   the way `npm run seed` does (T2's code, the configured seed value; 30-second timeout); for each beat whose `chat` path names an
   order, that order is in the book, the district in the beat's `rider` path is that order's district, and the buyer persona that
   holds on that beat (its own `personas` entry, else the top-level one) has that order's `buyer_name` and district, and the rider
   persona that holds on that beat has that district as its place; the seller id of beat 8 is the `seller_id` of at least one order in the book. A failure names the beat, the value in the file and the order's value.
2. `/stage`, laid out as `DESIGN.md` (Presenter stage) says, on a fixed 1,536 × 864 canvas: the tape with the beat's headline
   across the top (T4's `tape.tsx` with `size="stage"`, never redrawn); the desk in an `<iframe>` without a border, from the
   left stage edge, 624 px tall and 132 px from the top, 900 px wide on a beat that shows phones or a side column and 1,492 px
   wide on a beat that shows neither (`layoutOf`); on a beat that names them, the buyer's phone and, while `riderAvailable`, the
   rider's phone at the right (each 262 × 524 px with its status bar; the page inside is an `<iframe>` laid out 320 px wide and
   scaled to the 246 px screen with `transform-origin: 0 0`; the buyer's has `allow="microphone"` for card V), and above each
   phone the persona and its status line for the beat (for example "Rohani buyer, Kuala Selangor" over "A question about her
   parcel."); on a beat that names a `side`, a second `<iframe>` without a border in the phones' place (540 × 616 px, 952 px
   from the left and 140 px from the top); the caption under the devices; the bottom bar with the wordmark, the story rail,
   Reset (back to beat 1), Play or Pause (Play moves on every `autoplay_seconds`), Next, the short data-mode labels
   (`stage.mode.*`, `DESIGN.md`) and the BM / EN toggle. The address keeps the beat (`/stage?beat=3`). Each frame loads its path
   with `embed=1` added to the query, before any `#` (`withEmbed(path)`; T4 hides the header there, and the framed desk starts
   with the floor). A frame reloads only when its path changes, so a frame that keeps its path from one beat to the next keeps
   what it shows (beats 2 to 4, and 6 to 7). When the window is smaller than the canvas the whole canvas is scaled down with
   `transform: scale` to fit; it never reflows and never scrolls.
3. The stage knows what the framed desk shows. It listens for `message` events from its own origin whose data has `type:
   "redah:desk"` (T4 posts `{ type, at, orders, districts }` after each render of the framed desk) and keeps the latest one; the
   page's server part reads the same counts once with T4's `deskHeadline(db)`, so the first paint already has them. The report
   fills `{orders}` and `{districts}` in the beat's headline (the number counts when it changes, so the first beat counts up
   while the presenter plays the hours on the desk), and its `at` (an ISO timestamp with its offset) is shown in Malaysia time
   as the clock in the phones' status bars.
4. Keys: Right arrow, Page Down and Space go to the next beat; Left arrow and Page Up go back (a presenter clicker sends these),
   also while the focus is inside a frame, except in a text field (there the keys belong to the text). `P` toggles Play.
5. `src/stage/beats.ts`: `loadBeats(config)` (it throws on a beat that names a `side` and a phone), `beatFromQuery(value,
   count)` (clamps to 1..count, defaults to 1), `nextBeat`, `prevBeat`, `withEmbed(path)` (adds `embed=1` to the query and keeps
   a `#` part at the end: `/ops?replanned=1#orders` becomes `/ops?replanned=1&embed=1#orders`), `riderAvailable()` (reads `config/rider.json`;
   no file or `stage_phone` not true = `false`), `layoutOf(beat, riderAvailable)` (`side` when the beat names a side path; `phones` when it names a chat path, or a rider path while the rider phone is shown;
   otherwise `wide`), `visibleDevices(beat, riderAvailable)` (the phones the beat names, without `rider` while the rider phone
   is not shown), `railState(beat, steps)` (for each step of the rail: `done` below the beat's `rail`, `current` at it, `todo`
   above it), `focusOf(beat, riderAvailable)` (the beat's `focus` without `rider` while the rider phone is not shown) and
   `fillHeadline(text, report)` (returns the parts of T4's `Tape`: the words before, inside and after the `<b>` phrase as
   `{ text }` and `{ text, stress: true }`, and each `{orders}` or `{districts}` as a `{ count, stress? }` part holding the
   report's number, so the tape counts that number and the page never sets HTML from a string). The page uses only these.
6. On every beat that shows the buyer's phone, a 120 px image `/api/public/qr` with `stage.try` under it ("Imbas: jawab sendiri" /
   "Scan: answer it yourself") stands beside the buyer's phone where it covers no phone, caption or desk text (check it at 1536 ×
   864 with a test link in `.data/public-url.txt`, then delete the link); its `onError` hides both while the route answers 404 (card
   Q not merged or no public link), so the stage imports nothing from card Q and a stage without it looks as before. The desk
   frame keeps its 900 px width and the phones keep their places and sizes: the image never makes room by shrinking or moving them
   (in practice Codex narrowed the desk frame to about 828 px to fit it).
   Text in `locales/ms/stage.json` and `locales/en/stage.json`: headlines, captions, status lines, the role words, controls, the
   short data-mode labels (`stage.mode.replay` "Main semula · {date}" / "Replay · {date}", `stage.mode.live` "Langsung" /
   "Live", `stage.mode.rules_only` "Peraturan sahaja" / "Rules only"), and the rail labels `stage.rail.1` to `stage.rail.7`
   (Isyarat / Signals, Keputusan / Decision, Pembeli / Buyer, Lencong / Redirect, Manusia / Person, Peraturan baharu / New rule,
   Bukti / Proof). A headline is at most 38 characters without its tags and stresses one phrase; the defaults, in English and
   Malay: (1) "Flood warning · <b>{orders}</b> parcels at risk" / "Amaran banjir · <b>{orders}</b> bungkusan berisiko"; (2)
   "Hold it. <b>Ask the buyer first.</b>" / "Tahan dulu. <b>Tanya pembeli.</b>"; (3) "She answers <b>by voice.</b>" / "Dia jawab
   <b>dengan suara.</b>"; (4) "Redirect to <b>the pickup point.</b>" / "Lencong ke <b>pusat ambil.</b>"; (5) "Unclear twice.
   <b>A person decides.</b>" / "Dua kali kabur. <b>Manusia putuskan.</b>"; (6) "A new warning. <b>Codex writes the rule.</b>" /
   "Amaran baharu. <b>Codex tulis peraturan.</b>"; (7) "Tests pass. <b>A person approves.</b>" / "Ujian lulus. <b>Manusia
   luluskan.</b>"; (8) "Every decision <b>keeps its evidence.</b>" / "Setiap keputusan <b>ada buktinya.</b>"; (9) "Fewer failed
   deliveries. <b>Simulated.</b>" / "Kurang hantaran gagal. <b>Simulasi.</b>". Each caption is one sentence a presenter can say
   aloud, at most 14 words, written exactly so (it is the line the presenter reads from the screen, and it must claim nothing
   the product does not show): (1) "17 November, recorded: flood warnings spread from two districts to eight." / "17 November,
   rakaman: amaran banjir merebak dari dua daerah ke lapan."; (2) "A flood warning does not mean every street is flooded, so
   Redah asks first." / "Amaran banjir tidak bermaksud setiap jalan banjir, jadi Redah bertanya dahulu."; (3) "She answers by
   voice, in Malay; the model only transcribes and reads it." / "Dia menjawab dengan suara, dalam bahasa Melayu; model hanya
   menyalin dan membacanya."; (4) "The playbook sends it to the pickup point, never into a relief centre." / "Playbook
   menghantarnya ke pusat ambil, tidak sekali-kali ke pusat pemindahan."; (5) "Unclear twice, or any talk of refunds, and a
   person gets the whole thread." / "Dua kali kabur, atau sebut bayaran balik, dan seorang pegawai mendapat seluruh perbualan.";
   (6) "While we talked, Codex wrote this playbook and its tests, and ran them." / "Semasa kita berbual, Codex menulis playbook
   ini dan ujiannya, lalu menjalankannya."; (7) "Our acceptance tests pass, a person approves, and these parcels are replanned."
   / "Ujian penerimaan kami lulus, seorang pegawai meluluskan, dan bungkusan ini dirancang semula."; (8) "The seller gets this
   evidence pack for a late-shipment appeal." / "Penjual mendapat pek bukti ini untuk rayuan lewat hantar."; (9) "In our
   simulation of the recorded window, fewer deliveries fail." / "Dalam simulasi kami ke atas tetingkap rakaman, kurang hantaran
   yang gagal.". Each status line is at most 34 characters, in plain words, with no order id and no number in it; the defaults
   (buyer, then rider): (2) "A question about her parcel." / "Soalan tentang bungkusannya.", then "One parcel waits for its
   buyer." / "Satu bungkusan menunggu pembeli."; (3) "Hands full. She answers by voice." / "Dia menjawab dengan suara.", then
   the rider's line of (2); (4) "Collects it when the water drops." / "Ambil apabila air surut.", then "New drop: the pickup
   point." / "Hantaran baharu: pusat ambil."; (5) "Two replies nobody can act on." / "Dua jawapan yang tidak jelas.", then
   "Keeps it at the hub for now." / "Simpan di hab buat masa ini.". Variants stand ready for a card dropped or added on the day
   (`HARI-H.md`, scope order), so that no line claims what the screen does not show: for beat 3 without card V,
   `stage.variant.typed.headline` "She answers <b>in Malay.</b>" / "Dia jawab <b>dalam bahasa Melayu.</b>",
   `stage.variant.typed.caption` "She answers in Malay; the model only reads it, the playbook decides." / "Dia menjawab dalam
   bahasa Melayu; model hanya membacanya, playbook yang memutuskan." and `stage.variant.typed.buyer` "She types her answer." /
   "Dia menaip jawapannya."; for beat 3 with card C's live call (only after its check prints `CALL OK` on the event network; the
   director then also sets beat 3's `chat` path to `/call/<first order>`, framed with `embed=1` like any phone page),
   `stage.variant.call.headline` "She answers <b>on a call.</b>" / "Dia jawab <b>melalui panggilan.</b>",
   `stage.variant.call.caption` "Redah calls her in Malay; the model listens, the playbook decides." / "Redah menelefonnya dalam
   bahasa Melayu; model mendengar, playbook memutuskan." and `stage.variant.call.buyer` "She takes the call." / "Dia menjawab
   panggilan."; for beat 1 without card T7's hours file, `stage.variant.nohours.caption` "17 November, recorded:
   flood warnings in eight districts." / "17 November, rakaman: amaran banjir di lapan daerah.". The director swaps them in by
   editing the beat's keys in `config/stage.json`, and removes beat 8 or 9 the same way; the keys, Play and the rail work with
   fewer beats (a rail step that no beat names is never current), and a test loads a config of seven beats.
7. If the app sends `X-Frame-Options` or a `frame-ancestors` rule, allow `'self'` so the stage can frame its own pages.
8. Motion (`DESIGN.md`, the stage moments): when the beat changes the caption and the status lines cross-fade and the ring moves
   to its new phone; the phones and the side column slide in from the right on the first beat that shows them and leave the same
   way, and the desk frame takes its new width at once; the tape feeds in again when its words change and only counts when a
   number changes; `prefers-reduced-motion` turns all of it off.
9. Visual check: first fill this worktree's database, which starts empty (`.data/` is not in git): `npm run demo-reset`, or before card T6b is merged `npm run seed && npm run poll`; then start the app on port 3102 (`timeout 300 npx next dev -p 3102`, which stops itself after five minutes because a
   later sandboxed command cannot kill it by id; if the port is busy, print `PORT BUSY 3102` and stop), take `npx playwright
   screenshot --viewport-size=1536,864 http://127.0.0.1:3102/stage?beat=4 shots/stage.png`, the same for `?beat=1` into
   `shots/stage-1.png` and for `?beat=6` into `shots/stage-6.png` (while card H is not merged, write a `config/rider.json`
   with `{ "stage_phone": true }` for these shots only and delete it before you commit: `git status --short` must not list it;
   take `shots/stage-2dev.png` of `?beat=4` without it too: the buyer's phone alone beside the desk, no ring), open them with your image viewer, compare them
   with `DESIGN.md` (Presenter stage) and its `/stage` sketch, and fix anything cut off, overlapping or scrolled. In `shots/stage.png` the tape is the largest text on the page and
   its torn end is inside the canvas, the rail shows steps 1 to 3 done and step 4 current, the vermilion ring is on the rider's
   phone and on no other device, the buttons of the bar are square and each can be read (Play yellow with ink letters, Reset and
   Next outlined in paper with paper letters), the consignment note under the lanes is whole (not cut by the frame) with the
   followed parcel standing on it, and both phones show their pages. In `shots/stage-1.png` no phone is drawn, the lanes run
   across the stage to 44 px from its right edge, no box covers a lane's count or name, and the district list's last row is
   inside the frame; the same holds for the frame alone at an hour (`--viewport-size=1492,624
   'http://127.0.0.1:3102/ops?embed=1&at=15:14'` into `shots/stage-1-hour.png`). `?beat=8` into `shots/stage-8.png` and `?beat=9` into `shots/stage-9.png` show no phone and, in
   the wide frame, the seller's evidence sheet with its stamp and the replay plot with its three parcels and its comparison
   boxes, each ending inside the frame (`DESIGN.md`, Seller page and Replay summary). In `shots/stage-6.png` no phone is drawn, the bulletin sheet (or, after an
   approval, a replanned order's note) stands under the lanes, and the side column shows the playbooks and the compile run
   without a sideways scroll. Then the moment the demo is built around, which a fresh screenshot cannot show: a short Playwright
   script in `shots/` (git ignores it), against the app started with `REDAH_FAKE_MODEL=1` (a lane has no API key, and without
   the fake model every reply is read as `unclear`, `ujian` 28f), opens `/stage?beat=3`, sends in the buyer's phone a reply that
   moves the parcel (type the text of `data/fixtures/replies/relocated-ms-pps.txt` exactly, which the fake model knows, and send,
   or choose that sample voice note once card V is merged), waits 12 s without
   reloading (with the real models a voice reply takes 4 to 6 s on the built app and the desk re-reads every 5 s) and takes `shots/stage-reply.png`: the desk frame has changed on its own (`PRD.md` section 10, every screen re-reads
   its data): the note gains the buyer's reply line and its stamp is no longer the one it had, the followed parcel stands under
   the lane of its new status, that lane's count is vermilion with the tag "+1 · buyer reply" beside it, and the lane it left shows
   "−1".
   A desk frame that did not change is a bug of the desk, not of
   the script. Never run `npx playwright install`: the browser is already on the laptop.

Done when: `npm run gate -- P` prints `GREEN`; `/stage` moves through every beat with the keys, the buttons and Play in both
locales; `shots/stage.png`, `shots/stage-1.png` and `shots/stage-6.png` show every device of their beat whole at 1,536 × 864, and
`shots/stage-reply.png` shows the desk frame changed by the reply.

Out of scope: changing the desk, chat, rider or seller screens (T4, T5, H, T8 own them); new data.

Files you own: `app/stage/**`, `src/stage/**`, `config/stage.json`, `locales/*/stage.json`, `tests/stage/**`, `decisions/P.md`.
Test files that must exist when you finish (`npm test` lists them): `tests/stage/config.test.ts` (item 1) and
`tests/stage/beats.test.ts` (it also covers `withEmbed`,
`layoutOf`, `visibleDevices`, `railState`, `focusOf` and `fillHeadline`, `riderAvailable` with no file, with `stage_phone`
true and with it false, and `loadBeats` refusing a beat that names a side
column and a phone, on a config written inside the test, never on the ids or districts of `config/stage.json`).
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
