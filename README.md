# Redah

A disruption desk for parcel delivery. Public signals (river gauges, weather warnings, relief centres open, bulletins) come in; per-parcel decisions from
a fixed action menu go out; buyers get one message in Malay or English that fits their situation; sellers get an appeal pack; and
when a new kind of disruption appears, the desk writes a new playbook as tested code and asks a human to approve it.

Build direction: 01 Autonomous & Adaptive AI (the desk learns a rule it has never seen, and a person approves it), with 02
AI-Native Products & Operations.

Built from scratch on 5 December 2026 at the Sea x OpenAI Regional Codex Hackathon Malaysia (Kuala Lumpur), between 10:00 and
16:30. All code in this repository was written on that day by Codex under the direction of the team lead. No code existed before the
event. Brought in, with no code inside: the written specification (`PRD.md`, `AGENTS.md`, `cards/`, plain-language test
descriptions, screen text), a design brief (`DESIGN.md`: written text and two layout sketches, no images; the open-licence Barlow and JetBrains Mono fonts are npm packages installed on the day, like every other dependency), public data recorded
before the event in `data/fixtures/` and `data/ref/` (JPS water-level pages, MetMalaysia warnings, a JKM relief-centre page, a
postcode dataset, a station registry, DOSM district population, a district name table, a public-domain coastline from Natural
Earth), and sample data the team wrote (one bulletin with its expected normaliser output, buyer replies with their expected
classifications, and three synthetic voice notes of those replies made with ElevenLabs text to speech; the fake model returns these
when the network or the model is down).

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

## Status

Filled at the 15:30 feature freeze from the running build, one line per part of the demo, in four honest grades: works offline with
recorded data; works live (needs `OPENAI_API_KEY` or network); scripted for the demo; designed but not built. The replay is a
simulation: recorded public signals, synthetic orders and a simulated courier (`config/sim.json`); its numbers are not measured
deliveries. Every screen's header names the data mode: live or recorded signals, and synthetic orders.

## How Codex was used

Filled on the day from `codex-log.md` (card W): the team lead set the direction, scope and demo; parallel Codex lanes, each a
`git worktree` with its own Codex session, worked through task cards; a supervisor agent outside the repository dispatched the
cards, ran a gate that Codex wrote at 10:00 (`npm run gate -- <card>`) that every card had to pass before it was merged, including
the test files each card names, and merged the green branches; and the playbook compiler uses the Codex SDK at run time.

## Team

Redah: three members, Malaysia. Contact through the team lead's GitHub profile.
