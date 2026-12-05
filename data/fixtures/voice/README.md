# Sample buyer voice notes (sample data, not code)

Three synthetic voice notes in Malay, one for each kind of reply the demo shows: relocated to a relief centre, still at home, a
refund request. Each says exactly the text of the matching sample reply in `../replies/` (`expected.json` names it), so the fake
transcriber can return that text and the fake classifier then returns the classification already listed in
`../replies/expected.json`. They are the offline fallback for the voice reply (card V) and the "Play a sample voice note" button.

- Voices: ElevenLabs text to speech (`eleven_multilingual_v2`) on the team's paid Creator plan, which carries a commercial licence:
  two voices designed in that account (synthetic, no real person) and one AI clone of the team lead's own voice. Generated on 28
  November 2026, converted to MP3 24 kHz mono.
- Checked: transcribed back with ElevenLabs Scribe (each exactly the intended sentence) and with a local Whisper `small` model
  (word score 0.89, 0.89 and 1.00: `PPSSK` written as one word, `di rumah` for `kat rumah`).
- `expected.json`: file name → `transcript` (the exact text), `reply` (the matching sample reply file) and `sha256` of the file.
