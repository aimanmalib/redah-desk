# Replay scenarios

A scenario has a numeric `seed` for the synthetic order book and a `timeline` of entries sorted by `at`. Each entry contains an offset-bearing ISO timestamp and a `records` array of disruption records as defined in `src/lib/types.ts`. Validate the file with `scenarioSchema` in `src/orders/scenario.ts`.

Each entry is a snapshot for that hour. Between snapshots, carry forward the latest snapshot and apply only records with `starts_at <= hour < expires_at`. The first and last timestamps bound the replay. An empty final snapshot represents cleared conditions. Courier settings come from `config/sim.json`.

`synthetic-flood.json` covers 48 hours in Pasir Mas and Tumpat in Kelantan and Besut in Terengganu. It starts at watch, peaks at danger, then recedes. Its source references are empty because the readings are fictional.
