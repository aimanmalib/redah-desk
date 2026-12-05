# Q — Public phone access

- The root proxy forwards `x-redah-public` only after classifying the request. The root layout passes it to the shared Header. The Header renders the wordmark as text and omits the navigation on public pages, which also prevents Next from prefetching desk links. The demo reset script calls the visitor reset helper. Removing those integration points reverses the changes to the shared files.
- The landing card specifies one public data read, `GET /api/replay/latest`. The QR uses `GET /api/public/qr`. The landing page itself belongs to L and is enabled by its config flag after that merge. To hide it again, set `landing` to false.
- The proxy issues a random HttpOnly cookie scoped to `/try` and forwards it to the page on the first request. An immediate SQLite transaction assigns the first available configured order and enforces unique assignments. Reset deletes the rows and keeps the table available for the next session.
- The call cap uses monotonic elapsed time within the serving process, so freezing the recorded order clock leaves the one-hour window running. Restarting the server clears the in-memory window.
