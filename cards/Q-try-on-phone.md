# Q: try it on your own phone (Codex CLI on the director's laptop, after T5 and T6b are merged, 40 minutes)

Goal: a judge scans a QR code on the stage or the landing page and, on their own phone, answers for a parcel of their own: a
live call (card C) or the chat (T5, card V). The parcel then moves on the desk while the room watches. The app is reached
through a public HTTPS link that the director opens from the laptop (a tunnel); requests that come through it can reach only the
landing page and the buyer's side, never the desk's controls.

Read `PRD.md` sections 2, 8, 10 and 16, `DESIGN.md` (Landing, the phone pages), T5's chat routes and card C's call routes.

Deliver:
1. `config/public.json`: `orders` (the pool of order ids a visitor may get; ship it as an empty list: the director writes the
   ids right after this card is merged (ten `warning` orders that no demo beat uses), so no test may check which ids they are), `call` (false; the director sets
   true once card C's check prints `CALL OK`), `max_calls_per_hour` (60), `max_visitors` (40), `landing` (false; the director sets true once card L is merged) and `url_file` (".data/public-url.txt": the director's tunnel
   script writes the public link there; nothing in the app writes it).
2. The request guard in the file convention of the installed Next.js: Next 16 calls it `proxy.ts` (export `proxy(request)` and a
   `config` matcher, running on Node), and it must sit beside the `app/` directory, which in this repository is the root; a guard
   file anywhere else is ignored without an error (practice 4 Dec: a misplaced guard let a public request open the desk with 200,
   and its unit tests still passed because they called the function directly). Prove it is active: `next build` lists `ƒ Proxy
   (Middleware)`, and the curl lines below run against `next start`. A request is public when it carries `cf-connecting-ip` (the
   tunnel adds it) or its host (the `x-forwarded-host` header when present, else the `Host` header; never `request.url`) is not
   `localhost`, `127.0.0.1`, `[::1]` or a private address. A public request may reach only `/`, `/try`, `/call/<id>` and
   `/chat/<id>` for an id in `orders`, the routes those pages call for the same ids (`/api/call/<id>/session` and `/answer`,
   `/api/chat/<id>` and `/api/chat/<id>/voice`), `GET /api/call/sample/<name>`, `/api/public/**`, the read-only routes the landing
   page fetches (read card L's page and list each one), `/_next/**`, fonts and icons; anything else answers 404 with an empty body
   (the desk, the stage, the seller packs, the compiler, approvals, `demo-reset`, other orders). While `call` is false, a public
   `/call/<id>` and `POST /api/call/<id>/session` also answer 404. While `landing` is false, a public `/` answers a 307 redirect to `/try` built as an absolute URL from the request headers
   (`x-forwarded-proto`, then `x-forwarded-host` or `Host`) with `NextResponse.redirect`; once it is true, a public `/` answers 200 with
   the landing page, which on a public request leaves out its buttons to `/stage` and `/ops` (a fixed redirect stayed after card L
   was merged in practice, so the judges never reached the landing page; `tests/public/guard.test.ts` covers both values); never rewrite a public request to a URL
   built from the request (behind the tunnel it carries `https` and Next proxies to itself over TLS: practice 4 Dec, a 500 with the TLS error
   "wrong version number"), and never a relative `Location` (an invalid-URL error). Public `POST /api/call/<id>/session` beyond
   `max_calls_per_hour` in the last hour answers 429 (a counter in the guard's module). `config/public.json` is read on each
   request, so the director's edits apply without a rebuild. Local requests pass untouched. With `REDAH_PUBLIC_OPEN=1` (only in the
   scripted copy the director hosts after the event, which also runs with `REDAH_FAKE_MODEL=1`) every request passes.
3. `/try` (`app/try/**`): a phone page in the visitor's language (the header's Malay / English toggle): "Try Redah on your phone",
   the parcel this visitor gets (item, hub, district and its warning, the question the desk asks) and the buttons "Take the call"
   (`/call/<id>?lang=<the visitor's language>`, shown only while `call` is true) and "Reply by chat" (`/chat/<id>`). The first
   visit takes the next pool order that no visitor has (a cookie `redah_try` keeps it, so a reload gets the same parcel); a full
   or empty pool shows "All demo parcels are taken. Watch the stage." Assignments live in a table `try_visitors` (cookie id, order
   id, time; created if missing). `npm run demo-reset` must free the pool: add one call in `scripts/demo-reset.ts` (one of the two lines
   this card adds outside its own files, with the layout line below; card T6b is merged by then) that deletes every row of `try_visitors` when the table exists
   and prints how many it removed (in practice every pool parcel stayed taken after the first judging session);
   `tests/public/try.test.ts` covers a reset between two visitors. On a public request the header shows no tab and no link to
   `/ops`, `/stage`, the rider or the seller pages (they answer 404 there and the browser prefetches them: in practice every public
   page logged a 404). The guard marks a public request with the request header `x-redah-public: 1` and removes that header from
   every incoming request; the root layout reads it (one additive line in a file of card T4; say so in `decisions/Q.md`).
4. `GET /api/public/qr`: an SVG of the QR code for `<public link>/try` (the `qrcode` package that T0 installed;
   `Cache-Control: no-store`), or 404 while the file in `url_file` is missing or empty. Start the handler with `await
   connection()` (from `next/server`; with `cacheComponents` on, `export const dynamic` fails the build): without it `next build`
   prerendered the route while no link existed, so it answered 404 forever (practice 4 Dec); the same for any page or route that
   reads `config/public.json` or the url file (`/try`). Card P shows it on the stage and card L
   on the landing page as an image that hides itself on 404, so neither imports anything from this card.
5. Text in `locales/ms/try.json` and `locales/en/try.json`.
6. Visual check: start the app on port 3106 (`timeout 300 npx next dev -H 127.0.0.1 -p 3106`; busy port = print `PORT BUSY 3106` and stop),
   write a test link into the url file, take `npx playwright screenshot --device='iPhone 13' 'http://127.0.0.1:3106/try'
   shots/try.png` and `http://127.0.0.1:3106/api/public/qr` into `shots/qr.png`, open both with your image viewer and fix
   anything cut off; then delete the test link and run `npm run demo-reset`.

Done when: `npm run gate -- Q` prints `GREEN`; against `npx next start -H 127.0.0.1 -p 3106` after `npm run build`, `curl -s -o
/dev/null -w '%{http_code}' -H 'cf-connecting-ip: 1.2.3.4'` gives 200 for `/try`, 307 for `/` (`landing` ships false; 200 once the director sets it true), and 404 for `/ops`, `/stage` and
`/api/compile`; without that header (a local request) the same curl gives 200 for `/stage`, `/ops` and `/try` (paste the eight
lines).

Out of scope: sign-in, accounts, collecting anything about the visitor beyond the cookie, changing the desk or the stage.

Files you own: the guard file, `app/try/**`, `app/api/public/**`, `src/public/**`, `config/public.json`, `locales/*/try.json`,
`tests/public/*.test.ts`, `decisions/Q.md`.
Test files that must exist when you finish (`npm test` lists them): `tests/public/guard.test.ts` (45, 45d), `tests/public/try.test.ts`
(45b) and `tests/public/qr.test.ts` (45c).
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
