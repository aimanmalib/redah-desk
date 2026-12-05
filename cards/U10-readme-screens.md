# U10: the repository's front page (upgrade card, one lane from `main`, 20 minutes)

This is an upgrade card, written on the day after the product ran end to end. It follows `AGENTS.md` like every card. It
changes `README.md`, adds pictures under `docs/screens/` and one test, and touches no code of the product.
This card file arrives untracked in `cards/`: commit it as it is before anything else. Right after that commit and before
any edit: `mkdir -p shots && git show HEAD:README.md > shots/readme-before.md`.

Goal: a judge who opens the repository sees, before reading anything long, what Redah is, what it looks like, where to open
it, and how it was built. Today the README is text only, with no picture and no link.

Read `README.md`, `PRD.md` sections 1 and 17, and `cards/W-codex-log.md` (it fills one section of the README at 15:00).

Deliver:
1. Pictures of the running build, taken by you in this lane after `npm run demo-reset`, on port 3119 (`timeout 600 npx next
   dev -p 3119`; if the port is busy, print `PORT BUSY 3119` and stop), addresses as `http://127.0.0.1:3119/...` and sizes
   as `--viewport-size=1440,900`. Before the shots, request each page once with `curl -s -o /dev/null` (also
   `/ops?embed=1`): the first request compiles the route, and a frame on the stage would be blank. Stop the server by its
   pid when the shots are taken. Saved under `docs/screens/`:
   - `desk.png`: `/ops` at 1440 by 900 (the first screen, not the full page);
   - `stage-1.png`: `/stage?beat=1` at 1536 by 864;
   - `stage-9.png`: `/stage?beat=9` at 1536 by 864 (the last step, the replay);
   - `try-phone.png`: `/try` with `--device="iPhone 13"`;
   - `exercise.png`: `/exercise` at 1440 by 900, only if that page exists in `app/`.
   Use `npx playwright screenshot` as other cards do; wait until the page has drawn (`--wait-for-timeout=4000`). Open every
   picture with your image viewer before you keep it: the screen is styled, complete and holds no error text. A picture over
   500 KB is taken again as JPEG at quality 80 with a short Playwright script in `shots/` (and named `.jpg`). A helper
   script in `shots/` is an `.mjs` file with `import`: ESLint reads that folder and rejects `require()`. Never run `npx
   playwright install`.
2. `README.md`. Every sentence that is in it now stays, word for word, and the five headings `## Run`, `## What it does`,
   `## Status`, `## How Codex was used` and `## Team` stay as they are, with their text: other cards fill two of them later
   today. Add around them, in this order:
   - Directly under `# Redah`, before the first paragraph: the line "It holds the parcel first, then asks the buyer." and
     under it the picture `docs/screens/desk.png` (alt text: "The Redah desk: eight districts under an official warning, and
     what the desk did with each parcel").
   - Then a short list with the heading `## Open it`:
     - "Demo: https://redah.sasateguh.com (a copy on a server: recorded official signals, synthetic orders and sample
       answers the team wrote; no key needed)";
     - "Dataset: https://huggingface.co/datasets/sasateguh/flood-signals-my (one month of hourly official flood signals by
       district, built today by `scripts/export-dataset.ts` from hourly copies of the public pages that a server recorded
       before and during the event; those copies are not in this repository)";
     - "On a phone: open `/try` on the demo, answer as the buyer, and watch that parcel move on the desk."
   - After the existing opening paragraphs and before `## Run`: `## What you see`, with the other pictures, each under one
     sentence: the presenter stage ("`/stage`: one recorded flood in seven steps, each step the real desk in a frame"), the
     replay ("The last step, Proof: the same hours replayed under three policies; a simulation, as the Status section
     says"), the phone ("`/try`: a judge's phone becomes a buyer"), and the exercise sheet when its picture exists
     ("`/exercise`: the same flood as a tabletop exercise sheet"). Under them one line: "Pictures taken on 5 December 2026
     from the running build, with recorded signals and sample answers."
   - After `## What it does`: `## How it works`, a Mermaid `flowchart LR` that GitHub draws, with these boxes and arrows and
     no others: "Official signals (JPS gauges, MetMalaysia warnings, JKM relief centres, pasted notices)" to "Disruption
     records" to "Playbooks (tested code)" to "Guard (fixed action menu, never money)" to "Hold, ask the buyer, redirect, or
     hand to a person" to "Audit entry for every action"; and a second row: "A notice of a new kind" to "Codex writes a
     playbook and its tests" to "A person approves" to "Playbooks (tested code)". Give every box a short id and its label
     in double quotes inside square brackets, for example `sig["Official signals (JPS gauges, MetMalaysia warnings, JKM
     relief centres, pasted notices)"]`: GitHub's Mermaid fails on an unquoted parenthesis. "Playbooks (tested code)" is one
     box with one id, used by both rows. No `style`, `classDef`, HTML or `subgraph`. Under the chart one sentence: "The
     model reads a pasted notice and sorts a buyer's reply. It never chooses an action."
   - After `## How it works`: `## Pages`, a table of route and one line each, only for routes that exist under `app/` when
     you write it (`/`, `/ops`, `/stage`, `/try`, `/chat/<order>`, `/call/<order>`, `/seller/<id>`, `/rider`, `/built`,
     `/exercise`, `/sources`, `/evals`): what a person does or reads there, in at most twelve words each.
   Write plainly: no badge, no emoji, no slogan, no claim that is not already in this README, `PRD.md` or on a screen. The
   sentences this card gives in quotes are approved as written. Do not re-wrap the old paragraphs.
3. `tests/readme.test.ts` checks shape only: every relative picture path the README names exists; every file under
   `docs/screens/` is under 500 KB; each of the five headings is present exactly once as a whole line (`/^## Status$/m`);
   the README names no path under `shots/`. It asserts no sentence, no number of pictures and nothing inside a section:
   two sections change later today.

Done when: `npm run gate -- U10` prints `GREEN`; the README follows GitHub's own renderer rules (relative picture paths,
a fenced `mermaid` block); and nothing of the old README is lost: a short script in `shots/` splits
`shots/readme-before.md` and the new README on blank lines, collapses white space, and prints every old block (paragraph,
heading, code block) that is not in the new README unchanged. It must print none; paste its result. This is a one-off
check, never a test.

Out of scope: the product's code and screens; `codex-log.md`; the text of the Status and How Codex was used sections; any
video link (none exists yet).

Files you own: `README.md`, `docs/screens/**`, `tests/readme.test.ts`, `decisions/U10.md`. Do not touch anything else.
Test files that must exist when you finish (`npm test` lists them): `tests/readme.test.ts`.
Gate before you stop: run `npm run verify` and `git status --short`, paste both outputs; both must be clean.
