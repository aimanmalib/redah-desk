# V: buyer voice reply (Codex CLI on the director's laptop, after T5 is merged, 45 minutes)

Goal: a buyer can answer by voice, in Malay or English, from the chat on their phone. The voice note is transcribed, the transcript
goes through the same classifier and the same `handleReply` as a typed reply, and the order changes the same way. The thread shows
the voice note and what the model heard.

Read `PRD.md` sections 8 (Voice replies) and 10, `DESIGN.md` (Motion), `data/fixtures/voice/README.md` and T5's `src/chat/thread.ts`.

Deliver:
1. On `/chat/[orderId]`, a microphone button beside the reply box: tap to start, tap to stop, at most `max_seconds` from
   `config/voice.json` (default 30), recorded with the browser `MediaRecorder`; while recording, a timer and a stop control. The
   recording is posted to `/api/chat/[orderId]/voice` as `multipart/form-data` (field `audio`), its file name carrying the extension of its type (`audio/webm` → `.webm`,
   `audio/mp4` from iPhone Safari → `.mp4`; a test covers both). A "Play a sample voice note"
   menu lists the files of `data/fixtures/voice/`, each option showing the first words of its transcript in quotes (never a file
   name), and posts the chosen file the same way, so the demo needs no microphone. With no microphone permission the button is
   disabled and says why. Add the button and the bubble to the chat page with one import and one element each (T4 is finished
   by then).
2. `/api/chat/[orderId]/voice`: saves the audio as `.data/voice/<sha256 of the audio>.<ext>`, transcribes it in `src/chat/voice.ts`
   (`transcribe(audio, mimeType)`: the OpenAI SDK audio transcription with the model `transcribe` from `config/models.json`; with
   `REDAH_FAKE_MODEL=1`, or when the call fails or passes `model_timeout_ms`, the SHA-256 of the audio is looked up in
   `data/fixtures/voice/expected.json` and its `transcript` returned, and unknown audio returns `null`), then calls T5's
   `handleReply(db, orderId, transcript, { kind: "voice", audioPath, transcript })`; a `null` transcript goes through the same call
   with `reason: "transcription unavailable"` in `extra`, so the note is stored and counts as `unclear`.
3. The thread shows a voice message as a bubble with a play control, its length, and "Heard: <transcript>" under it
   (`voice.heard`, in this card's own locale files), chosen by the message's `kind` from the thread data, so a text message
   makes no voice request (a practice build fetched every message's audio to find out and logged a 404 for each); the
   confirmation the buyer gets is the same as for a typed reply. The bubble never widens the thread at 390 px or in the stage's
   phone (320 px wide): the audio control is at most the bubble's width and the transcript wraps (practice: an `<audio>` element
   pushed the thread to 484 px inside a 390 px frame and cut every bubble).
4. Text in `locales/ms/voice.json` and `locales/en/voice.json`; the button, the menu, the timer, the reasons and the bubble labels.
5. The presenter stage's phone frame already carries `allow="microphone"` (card P owns `app/stage/**`); there is nothing to add there.
6. Visual check: start the app on port 3104 (`timeout 300 npx next dev -p 3104`, which stops itself after five minutes because a
   later sandboxed command cannot kill it by id; if the port is busy, print `PORT BUSY 3104` and stop), post one sample
   (`curl -F audio=@data/fixtures/voice/relocated-ms-pps.mp3 http://127.0.0.1:3104/api/chat/<order>/voice`), take
   `npx playwright screenshot --device='iPhone 13' 'http://127.0.0.1:3104/chat/<order>?embed=1' shots/voice.png`, open it with your
   image viewer and fix anything cut off or wider than the screen; then `npm run demo-reset`. Never run `npx playwright install`.

Done when: `npm run gate -- V` prints `GREEN`; on `/chat/<an order in a warning district>` the sample note "relocated-ms-pps" leads to
the same decision and confirmation as the typed sample reply; a real recording in Chrome reaches the route (with the fake model
it is stored as `unclear`).

Out of scope: outbound calls, text to speech, other languages.

Files you own: `src/chat/voice.ts`, `app/api/chat/[orderId]/voice/**`, `components/chat/voice-*.tsx`, `config/voice.json`,
`locales/*/voice.json`, `tests/chat/voice.test.ts`, `decisions/V.md`, the two added lines in the chat page and the voice branch
(`kind === "voice"`) of the chat thread list.
Test files that must exist when you finish (`npm test` lists them): `tests/chat/voice.test.ts` (each sample note returns its
transcript, unknown audio returns `null`, a sample note leads to the same decision as its typed reply).
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
