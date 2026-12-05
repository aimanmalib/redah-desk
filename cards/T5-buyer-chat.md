# T5: buyer chat (local lane, after T3 and T4 are merged, 11:30 to 13:30)

Goal: the agent asks, the buyer answers in Malay or English, the playbook decides, the buyer gets a confirmation; unclear or money
talk escalates.

Read `PRD.md` section 8, `config/templates.json`, `config/promise.json`. Tests first from `ujian-tingkah-laku.md` section "Chat".

Deliver:
1. `src/chat/templates.ts`: render a template id in the order's locale with the order fields.
2. `src/chat/classifier.ts`: `src/lib/model.ts` call with a Zod schema returning `intent`, `place`, `evacuation_centre` and
   `district`; the fake model returns `data/fixtures/replies/expected.json` for the sample replies (tests assert against that file); on a model error or after `model_timeout_ms` the reply is stored as
   `unclear` with the reason `model unavailable` (`PRD.md` section 8). Judges may type any reply on the chat screen (`ujian` 28b to 28f).
3. `src/chat/thread.ts`: shows the thread from the `messages` rows (the engine stores its outbound rows itself; render each with
   `templates.ts`), stores the buyer's replies, handles an
   inbound reply in one exported function `handleReply(db, orderId, text: string | null, extra?)` (`extra` = `{ kind: "voice" |
   "call", audioPath?, transcript, reason? }` is stored on the message row; card V sends voice replies and card C live call
   answers through it; a `null` text skips the
   classifier and stores the reply as `unclear` with `extra.reason`; it returns the stored message id) (classify, store it with the classifier output columns, call T3's `decideOrder(db, orderId)` (from a route, through T3's `engineInChild(["decide", orderId])`), send the confirmation for what was decided (`PRD.md` section 8);
   never apply an action itself), applies the escalation rules (unclear twice,
   complaint or money once), and exposes a `timeouts()` job that turns silent threads older than `buyer_reply_hours` into the
   playbook's no-reply branch.
4. `/api/chat/[orderId]` for the simulator screen, and `threadFor(db, orderId)` exported from `src/chat/thread.ts` (the chat
   screen's message list). Wire it into T4's chat view model (the one `tests/desk/chat-view.test.ts` covers) as a separate small commit
   once T4's round 2 is merged into `main` (merge `main` into your branch first); you own that file for that commit only. Wire
   `timeouts()` into `scripts/poll.ts` as a separate small commit after T3's
   poll wiring is merged; you own `scripts/poll.ts` for that commit only.

Done when: tests cover the four intents, both locales, the two escalation rules, the timeout branch, the evacuation-centre flag and
the `district` field, and the confirmation after a reply (`confirm_redirect`, and `confirm_hold` at `danger`); on the chat screen a reply "Saya dah pindah ke PPS SK Parit
Mahang" to an order in a `warning` district leads to `redirect_pickup_point` (or `escalate` when the district has no configured
pickup point), and the order's audit shows it.

Out of scope: real messaging channels.

Files you own: `src/chat/**` except `src/chat/voice.ts` (V), `tests/chat/**` except `tests/chat/voice.test.ts` (V), `app/api/chat/**`
except `app/api/chat/[orderId]/voice/**` (V), `data/fixtures/replies/**`, `scripts/poll.ts` (the wiring commit in item 4 only), `locales/ms/chat.json` and `locales/en/chat.json` (new). Do not touch anything else, in particular `package.json`, the lockfile and other cards' folders.
Test files that must exist when you finish (`npm test` lists them): `tests/chat/templates.test.ts`, `tests/chat/classifier.test.ts`, `tests/chat/thread.test.ts`.
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
