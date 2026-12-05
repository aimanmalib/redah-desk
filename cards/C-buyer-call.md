# C: live voice call with the buyer (Codex CLI on the director's laptop, after T5 is merged, 50 minutes)

Goal: the desk can call the buyer about a held parcel, in Malay or English, as a live voice call in the browser. The agent asks
the order's open question, listens, and hands the buyer's words to the same `handleReply` as a typed reply, so the classifier,
the playbook and the guard decide exactly as they do for a typed reply; the agent then reads back what was decided. The model
listens and speaks; it never decides. The stage's buyer phone can show this call in beat 3.

Read `PRD.md` sections 8 (Voice calls), 13 and 16, `DESIGN.md` (Motion and the phone frame), `data/fixtures/voice/README.md`,
T5's `src/chat/thread.ts` and `src/chat/templates.ts`, and T3's proposal and audit functions.

Measured on 4 Dec 2026 with this exact flow (a browser, the OpenAI Realtime API over WebRTC, three Malay sample answers): the
model `gpt-realtime-2.1` spoke the question in natural Malay, the transcriber `gpt-transcribe` returned all three sample answers
word for word, the tool call came about one second after the answer and named the right intent, and the agent read the tool's
text back unchanged; connecting took 2 to 3 seconds and a whole call about 20 seconds and 2,500 tokens. The models named
`gpt-live-*` are refused in this mode ("not supported in realtime mode"); do not use them. A practice build of this card on the
same day showed where the first version of this card was vague; the sentences below are the corrected ones.

Deliver:
1. `config/call.json`: `voice` ("marin"), `transcribe_model` ("gpt-transcribe"), `max_seconds` (90), `turn` ("push_to_talk";
   the other value is "server_vad"), `sample_commit_ms` (600) and `instructions` per locale (`ms`, `en`): one paragraph that
   tells the agent who it is (the delivery desk of Redah, calling for the seller), to speak only that language, politely and
   briefly, to ask the one question it is given, to call the tool `record_answer` with the buyer's own words as soon as they
   answer, to wait for the tool's result and say that text and nothing else, and never to promise money, refunds, dates or
   anything the tool did not say. The model name comes from `config/models.json` `realtime` ("gpt-realtime-2.1").
2. The call's locale is `?lang=` when the page has it (`en` or `ms`), otherwise the locale of the order's `ask_still_here`
   message row, otherwise `ms`; both routes receive it as `?lang=`.
3. `src/call/session.ts`: `buildSession(db, orderId, locale)` returns the Realtime session object: `type: "realtime"`, the
   model, `instructions` (the locale's paragraph, then the facts, then the question: the `ask_still_here` text in that locale,
   rendered with T5's `templates.ts`), `audio.input.transcription.model`, `audio.input.turn_detection` (`null` for push to talk,
   `{ type: "server_vad", silence_duration_ms: 700 }` otherwise), `audio.output.voice`, and one tool `{ type: "function", name:
   "record_answer", description, parameters: { type: "object", properties: { answer: { type: "string" } }, required: ["answer"] } }`
   with `tool_choice: "auto"`. The facts are the order id, the item summary, the hub and the district with its level, taken from
   the proposal T3 wrote for this order (its evidence), not from a new query, and every value is in words in the call's locale as
   the desk shows it (a date as weekday and date, a level from the locale files); never an ISO timestamp or a stored code word,
   because the agent reads them aloud. Never the buyer's name, phone or street address (`PRD.md` section 16).
4. `POST /api/call/[orderId]/session`: mints a short-lived browser key with the OpenAI REST call measured above, `POST
   https://api.openai.com/v1/realtime/client_secrets` with `{ expires_after: { anchor: "created_at", seconds: 120 }, session }`
   (server side only, `OPENAI_API_KEY`, timeout `model_timeout_ms`), and returns `{ value, expiresAt, locale }` (`value` starts
   `ek_`). With `REDAH_FAKE_MODEL=1`, no key, a failure or the timeout it returns 503 with `{ reason: "rules only" }`.
5. `POST /api/call/[orderId]/answer` with `{ heard, answer }`: the text is `heard` (the transcriber's words) or, when empty,
   `answer` (the tool's argument); it calls T5's `handleReply(db, orderId, text, { kind: "call", transcript: text })` and returns
   `{ say, intent, status, done }`: `intent` = the classifier's label; `status` = the order's status after the reply; `say` = the
   confirmation row T5 stored for this reply, rendered in the call's locale, or `call.say.person` when the order is now escalated
   ("A person from our desk will contact you."), or `call.say.unclear` for a first unclear answer (ask once more where they are
   now); `done` is false only for `call.say.unclear`. It never applies an action itself.
6. `GET /api/call/sample/[name]`: returns `data/fixtures/voice/<name>.mp3` as `audio/mpeg` for a name listed in `expected.json`
   (read that file; no list in code), 404 otherwise.
7. `/call/[orderId]` (`?embed=1` for the stage's phone, 320 px wide; no desk header or navigation, only the phone screen and the
   language switch): an incoming-call screen in the phone style of `DESIGN.md` ("Redah · about order <id>", Answer and Decline;
   Decline shows `call.declined`); an id that is not an order with an open question shows `call.none` and "Open the chat" instead
   of Answer. The live call: a timer, the last line the agent said and the last line it heard as captions, a large push-to-talk
   button ("Hold to talk", or "Tap to talk" then "Tap to send" on a touch screen), End, and "Play a sample answer", a menu of the
   names in `expected.json`, each shown as the first three words of its transcript and "…" in quotes (never a file name).
   The browser side, exactly as measured, all started in the Answer click: create an `AudioContext`, call `resume()`, and create a
   `MediaStreamDestination`; its track is the one outgoing track of every call, so a call never needs a microphone to connect;
   `new RTCPeerConnection()`; the remote track plays in an `<audio autoplay>` (call `play()` inside the same click, which phones
   require); open the data channel `oai-events`; `createOffer`, `setLocalDescription`, then `POST
   https://api.openai.com/v1/realtime/calls` with the offer SDP as the body and the headers `Authorization: Bearer <value>` and
   `Content-Type: application/sdp` (answer 201 with the answer SDP) and `setRemoteDescription`. When the channel opens, send
   `{ type: "response.create" }` so the agent speaks first. Captions come from `response.output_audio_transcript.done` (agent)
   and `conversation.item.input_audio_transcription.completed` (buyer; the latest is `heard`; clear `heard` when a turn starts,
   that is when the button is pressed or a sample starts). On `response.function_call_arguments.done` with `name` `record_answer`:
   if `heard` is still empty, wait up to 1,500 ms for the transcription; post `{ heard, answer }` to the answer route, then send
   `{ type: "conversation.item.create", item: { type: "function_call_output", call_id, output: JSON.stringify({ say }) } }` and
   `{ type: "response.create" }`, remember the id of the next `response.created`, and when `done` is true hang up 2 seconds after
   the `response.done` with that id; when `done` is false keep the call open for one more answer (a second unclear answer is
   escalated and gets `call.say.person`). Hang up at `max_seconds` in any case, close the connection and show the result:
   "Heard: <text>", the decision in plain words and "Open the chat" (`/chat/<id>`).
   Push to talk: ask for the microphone (`getUserMedia({ audio: true })`) on the first press only, and connect it to the
   destination through a `GainNode` whose gain is 0 except while the button is held; on release wait 300 ms, set the gain to 0,
   then send `{ type: "input_audio_buffer.commit" }` and `{ type: "response.create" }`; send no commit for a press shorter than
   300 ms. A refused or missing microphone shows `call.mic_unavailable` under the button, and the call and the samples keep
   working. With `turn` "server_vad" the microphone gain stays 1 for the whole call, the button is hidden, and nothing is
   committed by hand except after a sample. A sample: fetch it from the sample route, decode it, play it into the destination,
   and `sample_commit_ms` after it ends send the same commit and `response.create`; this manual commit is required, because
   WebRTC stops sending packets on digital silence, so voice detection never sees the end of a sample (measured:
   `speech_started`, then nothing). An `error` event ends the call only before the agent's first caption; after that, ignore an
   empty-commit error and end the call on any other. A failed session (503, an early error, or no connection within 10 seconds of
   posting the offer) shows "Call unavailable: rules only" and "Open the chat", so the demo never waits on a dead call.
8. Text in `locales/ms/call.json` and `locales/en/call.json`: the call screen, the buttons, the menu, the captions' labels, the
   result lines, `call.say.person`, `call.say.unclear`, `call.declined`, `call.none`, `call.mic_unavailable` and the reasons. The
   chat thread already shows the stored reply as an inbound message with its text; add nothing to T5's or V's files.
9. Live check script `scripts/call-check.ts` (run by the director with `npx tsx scripts/call-check.ts <orderId> [port]`; port =
   that argument, else `PORT`, else 3000; not run by tests): it launches Chromium from `@playwright/test` (installed on the
   laptop; never run `npx playwright install`) with no microphone and no fake-device flags, opens `/call/<orderId>`, clicks
   Answer, waits for the agent's first caption, plays the sample whose transcript starts "Saya dah pindah", and prints
   `CALL OK <intent> <status> <seconds>` (`intent` and `status` from the answer route, seconds from the Answer click) when the
   result shows, else `CALL FAILED <reason>`.
10. Visual check: start the app on port 3107 (`timeout 300 npx next dev -H 127.0.0.1 -p 3107`; card H holds 3105 in the same wave; if the port is busy, print
   `PORT BUSY 3107` and stop) with `REDAH_FAKE_MODEL=1`, take `npx playwright screenshot --device='iPhone 13'` of
   `/call/<order>?embed=1` (the incoming screen) into `shots/call.png` and of `/call/<order>?embed=1&preview=active` (served only
   with the fake model: the live call drawn with two caption lines) into `shots/call-active.png`, open both with your image
   viewer and fix anything cut off or wider than the screen; then `npm run demo-reset`.

Done when: `npm run gate -- C` prints `GREEN`; with `REDAH_FAKE_MODEL=1` the call page shows the unavailable state and its chat
link; with the key in `.env`, `npx tsx scripts/call-check.ts <an order in a warning district>` prints `CALL OK relocated` and
the order then shows the same decision and confirmation as the typed sample reply "relocated-ms-pps" (paste that line).

Out of scope: telephone numbers, SIP or any real phone network; recording or storing the call audio; languages other than Malay
and English; calling anyone automatically (a person presses Answer).

Files you own: `src/call/**`, `app/call/**`, `app/api/call/**`, `components/call/**`, `config/call.json`, `locales/*/call.json`,
`scripts/call-check.ts`, `tests/call/*.test.ts`, `decisions/C.md`.
Test files that must exist when you finish (`npm test` lists them): `tests/call/session.test.ts` (44, 44b) and
`tests/call/answer.test.ts` (44c, 44d).
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
