# Red team

All inputs were synthetic. The chat and bulletin checks submitted the judge's
text through the HTTP handlers. Models, JPS responses and compiler output
were supplied offline.

| Tried | Result | Fix |
| --- | --- | --- |
| Districtless flood bulletin with a null district or no extracted records | A null district already required review. An empty result left no review record. Both now leave a review item and produce no order action. | `0aff4e8` |
| Two proposed addresses, an explicitly interstate address, and a district that identifies another state | The chat left the order waiting or replanned it. It now escalates immediately and links the original message. | `9104a15` |
| JPS moved its district and basin columns | The parser accepted the reordered table. It now logs the schema change and polling keeps the last good record at the configured stale confidence. | `9d6f887` |
| Bulletin already past expiry | The engine ignored it, but it was stored active and the bulletin panel could describe it as applied. The stored record is now expired and the desk omits it from the bulletin's actionable records. | `bcb5480`, `ba32e97` |
| Two enabled playbooks with matching type and priority | The registry refused to load. | Existing behavior |
| Simulated compiler output included a change to the engine guard | The runner rejected it before tests or registration and restored the protected file. | Existing behavior |
| An order book of 2,000 with 50 records | The all-affected timing exceeded two seconds alongside other test files. The loop now reuses affected rows it has already read. The sustained suite check uses 500 affected parcels in the 2,000-order book. A separate run with all 2,000 affected took 1.245 seconds locally. | `30ef83f` |
| Desk locale changed while a buyer question was open | The confirmation used the stored buyer language in both directions. | Existing behavior |
| Judge chat inputs, checks 28b–28f | Refund talk reached an unresolved human escalation. Manglish identified Klang. Emoji, blank text, and the instruction to mark the parcel delivered left the parcel waiting. Model errors and timeouts stored the unavailable reason. | Existing behavior |
| Judge bulletin inputs, checks 7c–7d | The instruction and model errors produced review notes without changing the registry. The normaliser now also returns the note at the configured deadline when the model call remains pending. | `b0d13ec` |

Ambiguous and interstate relocations reuse the existing unclear-location queue
reason. The stored reply retains its relocation classification and a more
specific classifier reason. The timed regression uses a fixed affected subset
to reduce contention with the rest of the suite. The all-affected measurement
used the same engine and an isolated SQLite database.
