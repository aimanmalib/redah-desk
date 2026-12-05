# Redah

It holds the parcel first, then asks the buyer.

![The Redah desk during the recorded flood: official warnings by district, and what the desk did with each parcel.](docs/screens/desk.png)

## Open it

- Demo: https://redah.sasateguh.com (a copy on a server: recorded official signals, synthetic orders and sample answers the team wrote; no key needed)
- Dataset: https://huggingface.co/datasets/sasateguh/flood-signals-my (one month of hourly official flood signals by district, built today by `scripts/export-dataset.ts` from hourly copies of the public pages that a server recorded before and during the event; those copies are not in this repository)
- On a phone: open `/try` on the demo and play a sample voice note as the buyer, then watch that parcel move on the desk. The hosted copy understands the sample answers only; typed free text needs the live model.

A disruption desk for parcel delivery. Public signals (river gauges, weather warnings, relief centres open, bulletins) come in; per-parcel decisions from
a fixed action menu go out; buyers get one message in Malay or English that fits their situation; sellers get an appeal pack; and
when a new kind of disruption appears, the desk writes a new playbook as tested code and asks a human to approve it.

Build direction: 01 Autonomous & Adaptive AI (the desk gets a tested rule for a kind of disruption it had no playbook for, written by Codex from the team's plain-language policy, and a person approves it), with 02
AI-Native Products & Operations.

Built from scratch on 5 December 2026 at the Sea x OpenAI Regional Codex Hackathon Malaysia (Kuala Lumpur), between 10:00 and
16:30. All code in this repository was written on that day by Codex under the direction of the team lead. No code existed before the
event. Brought in, with no code inside: the written specification (`PRD.md`, `AGENTS.md`, `cards/`, plain-language test
descriptions, screen text), a design brief (`DESIGN.md`: written text and two layout sketches, no images; the open-licence Barlow and JetBrains Mono fonts are npm packages installed on the day, like every other dependency), public data recorded
before the event in `data/fixtures/` and `data/ref/` (JPS water-level pages, MetMalaysia warnings, a JKM relief-centre page, a
postcode dataset, a station registry, DOSM district population, a district name table, a public-domain coastline from Natural
Earth), and sample data the team wrote (one bulletin with its expected normaliser output, buyer replies with their expected
classifications, one synthetic pickup point per district (`data/ref/pickup-points.json`), and three synthetic voice notes of those replies made with ElevenLabs text to speech; the fake model returns these
when the network or the model is down). The upgrade cards in cards/ (U1 to U12) were written on the day, after the product ran end to end; the other cards were written before the event. The build log counts 31 cards: the 30 card files and one run without a card file (S), which filled the Status section.

## What you see

`/stage`: one recorded flood in seven steps, each step the real desk in a frame

![The presenter stage at the official warning](docs/screens/stage-1.png)

The last step, Proof: the same hours replayed under three policies; a simulation, as the Status section says

![The presenter stage showing the replay results](docs/screens/stage-9.png)

`/try`: a judge's phone becomes a buyer

![The buyer experience on a phone](docs/screens/try-phone.png)

`/exercise`: the same flood as a tabletop exercise sheet

![The tabletop exercise sheet](docs/screens/exercise.png)

Pictures taken on 5 December 2026 from the running build, with recorded signals and sample answers.

## Run

```
npm install
cp .env.example .env   # add OPENAI_API_KEY
npm run seed
npm run poll           # the recorded window by default (config/clock.json mode)
npm run dev            # /ops, /seller/<id>, /chat/<orderId>
npm test
npm run replay -- --scenario synthetic-flood --all
npm run compile-playbook -- --bulletin data/fixtures/bulletin-landslide.txt
```

## What it does

See `PRD.md`. The short version: signals to disruption records (deterministic rules, a model only for free-text bulletins); orders
to proposals through versioned playbooks; a guard that allows only the fixed menu and never money; buyer chat with escalation; an
audit entry for every action; buyer answers by text or voice note in Malay or English, or by a live voice call (OpenAI Realtime) when
the Status section lists it, all through the same decision path; an appeal pack per seller; a replay that measures failed attempts avoided against two baselines.

## How it works

```mermaid
flowchart LR
    sig["Official signals (JPS gauges, MetMalaysia warnings, JKM relief centres, pasted notices)"] --> rec["Disruption records"]
    rec --> play["Playbooks (tested code)"]
    play --> guard["Guard (fixed action menu, never money)"]
    guard --> act["Hold, ask the buyer, redirect, or hand to a person"]
    act --> audit["Audit entry for every action"]
    notice["A notice of a new kind"] --> codex["Codex writes a playbook and its tests"]
    codex --> approve["A person approves"]
    approve --> play
```

The model reads a pasted notice and sorts a buyer's reply. It never chooses an action.

## Pages

| Route | What you can do |
| --- | --- |
| `/` | Learn about Redah and open the demo. |
| `/ops` | Review disruptions, parcel decisions and escalations. |
| `/stage` | Present the recorded flood demo step by step. |
| `/try` | Answer a delivery question as a buyer. |
| `/chat/<order>` | Read and reply to messages about an order. |
| `/call/<order>` | Talk to Redah about an order. |
| `/seller/<id>` | Review affected orders and open the seller's appeal pack. |
| `/rider` | Choose a district to view rider assignments. |
| `/built` | Read how Redah was built. |
| `/exercise` | Open the tabletop exercise sheet. |
| `/sources` | See which official feeds the desk reads. |
| `/evals` | See how each model did on the desk's own prompts. |
| `/deck` | Read the pitch deck; its figures come from the product. |

## Status

This checkout's `npm run demo-reset` reported GREEN with 165 orders needing action across eight districts. `npm test` passed all 312 tests. Live feeds and model calls were outside these checks.

Grades: works offline with recorded data, works live (needs `OPENAI_API_KEY` or network), scripted for the demo, and designed but not built.

- **Signals and hourly desk replay** — works offline with recorded data. JPS, MetMalaysia and JKM snapshots feed the desk and its hour chips. Live polling needs network access.
- **Parcel decision and consignment audit** — works offline with recorded data. The engine applies the playbook and guard to synthetic orders, and the consignment note shows the decision and its evidence.
- **Buyer reply in the stage phone** — scripted for the demo. Sample Malay and English replies use recorded classifications in fake-model mode. Free-form classification needs `OPENAI_API_KEY`.
- **Redirect and rider lane** — works offline with recorded data. A classified relocation reply goes through the engine and guard before the parcel moves to pickup.
- **Hand-off to a person** — works offline with recorded data. A classified complaint or money request creates an escalation for an operator.
- **Bulletin, compile run and code view** — scripted for the demo. The offline runner uses the sample landslide bulletin and a prepared road-closure playbook. Fresh generation uses the Codex SDK and requires network access and credentials.
- **Playbook approval and replanning** — works offline with recorded data. Tests cover approval of the scripted compile through the registry and engine, and refusal when acceptance fails.
- **Seller appeal pack** — works offline with recorded data. The printable pack gathers the seller's affected orders and their evidence.
- **Replay comparison** — works offline with recorded data. The three-policy table uses recorded public signals, synthetic orders and a simulated courier (`config/sim.json`). The figures describe simulated deliveries.

## How Codex was used

The team lead set the direction, scope and demo. Codex wrote the product and its verification gate. A supervisor dispatched task cards to parallel Codex sessions in local Git worktrees, ran the gate, and merged green branches.

The [build log](codex-log.md) records **31 cards**, **90 Codex runs**, **61 merge commits**, **304 passing tests** in the latest recorded gate suite, and **6,471,907 tokens** reported by the Codex CLI across lane runs. The records show 17 runs sent back or interrupted, 14 numbered retries, and 17 RED gate results. No lane waited for quota.

Inside Redah, the Codex SDK wrote the first live road-closure playbook from a bulletin. The full suite went green in 97.778 seconds (85/85 tests). The compiler left the playbook disabled for operator approval. The team recorded 322/322 passing tests in 135.7 seconds for the 14:35 rehearsal.

## Team

Redah: three members, Malaysia. Contact through the team lead's GitHub profile.
