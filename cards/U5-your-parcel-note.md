# U5: a visitor's phone shows what the desk did with their answer (upgrade card, one lane from `main`, 25 minutes)

This is an upgrade card, written on the day after the product ran end to end. It follows `AGENTS.md` like every card, with one
difference: the files it may edit in another card's module are named at the end, and nothing else of that module changes. The
demo path of `PRD.md` section 17 works exactly as before, and no existing test changes its expectation. This card file arrives
untracked in `cards/`: commit it as it is before anything else, and commit your work before any `npm run demo-reset` (the reset
restores the working tree and may remove files that are not committed).

Goal: a judge who scanned the QR code and answered for their parcel sees, on their own phone, what the desk did with that
answer, step by step: what the model read, which playbook decided, the safety check, the stamp. Today the phone only shows the
confirmation message, and the proof is on a screen the judge may not be looking at.

Read `PRD.md` sections 8, 10 and 16, card Q, item 1 of card T4 (the consignment note, `latestOrder`) and `DESIGN.md`
(Consignment note, the phone pages).

Deliver:
1. `/try`, for a visitor whose parcel the desk has decided since they got it (the order has at least one reply from the
   buyer, by text, voice or call; never compare times: the demo clock is fixed, so every row carries the same time, `PRD.md`
   section 10): under the parcel, the section `try.done.title` ("What the desk did with your answer" /
   "Apa yang meja buat dengan jawapan anda") with the log lines of that order's consignment note, built by T4's
   `latestOrder` for that order and worded by the note's own line formatter (import both; when the formatter is not exported,
   export it from T4's note component, and never write a second wording), each line with its time in mono as the note prints
   them; `latestOrder` falls back to the newest handled order for an id it does not know, so draw the section only when the
   order it returns is the visitor's;
   then the note's stamp word, then the sentence `try.done.look`: "Look at the big screen: your parcel is now under
   {lane}." / "Lihat skrin besar: bungkusan anda kini di bawah lorong {lane}.", where `{lane}` is the short lane name of the
   order's status as the desk prints it; an order whose status has no lane (a buyer who is still at home has the parcel
   delivered as normal) gets the lines and the stamp without that sentence. Before any reply the section is not drawn. The page re-reads its data every
   `refresh_seconds` while it is visible, like every screen.
2. The way back: on a public request (the request header `x-redah-public: 1` that card Q's guard sets), the chat page shows
   under the thread, and the call page shows on its end screen, one link `try.back` ("See what the desk did" / "Lihat apa
   yang meja buat") to `/try`. On a local request neither page changes, so the stage's phones look exactly as before.
3. Nothing new is reachable from outside: `/try` already is, and this card adds no route. The section prints no other
   visitor's order and no buyer name beyond what `/try` already shows.
4. Visual check on the built app, because a public request does not hydrate under `next dev` (measured twice in practice):
   `npm run demo-reset`, put two `warning` orders into `config/public.json` `orders` for the shots only (restore the file
   before you commit), `npm run build`, then `REDAH_FAKE_MODEL=1 timeout 300 npx next start -H 127.0.0.1 -p 3115` (if the port
   is busy, print `PORT BUSY 3115` and stop). A short Playwright script in `shots/` opens `/try` as an iPhone 13 with the
   request header `x-forwarded-host: example.trycloudflare.com`, follows "Reply by chat", sends the text of
   `data/fixtures/replies/relocated-ms-pps.txt`, follows the new link back and takes `shots/u5-try-done.png` (full page): the
   section shows the reply line, the playbook line, the safety-check line and the stamp, and the lane named in the last
   sentence is the pickup-point lane. Open the shot with your image viewer before you claim it. Never run `npx playwright
   install`.

Done when: `npm run gate -- U5` prints `GREEN`; `/try` draws the section only after the visitor's own order has a buyer
reply, with the note's own lines, and never another order's; the link shows on a public chat page and call page and on neither when the request is local; both
locales.

Out of scope: the desk, the stage, the guard's rules, the classifier, the call itself.

Files you own: `tests/public/note.test.ts`, `decisions/U5.md`. Files of other cards you may edit, and only for the lines this
card names: card Q's `app/try/**`, `src/public/**`, `locales/ms/try.json` and `locales/en/try.json` for item 1 and the link's
text; the export of the note's line formatter under `components/floor/**` (card T4, the export only); the chat page under `app/chat/**` (card T4) and the end screen under `components/call/**` or `app/call/**` (card C) for
the one link of item 2. Do not touch anything else, in particular `package.json`, the lockfile, `config/public.json` as
committed and other cards' folders.
Test files that must exist when you finish (`npm test` lists them): `tests/public/note.test.ts`.
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
