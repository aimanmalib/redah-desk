# Task cards (read `../PRD.md` and `../AGENTS.md` first)

The team lead directs the build from one laptop. Each local lane is a `git worktree` with its own Codex session; up to six lanes
run at the same time. Only the director merges to `main`.

| Card | Module | Runs | Depends on | Time box | Lane on the day |
|---|---|---|---|---|---|
| T0 | scaffold | Codex CLI in the main checkout | none | 10:00 to 10:20 | main |
| T1 | signals | local lane | T0 | 10:20 to 11:20 | wave 1 |
| T2 | orders and scenarios | local lane | T0 | 10:20 to 11:20 | wave 1 |
| T3 | engine, guard, playbooks, audit | local lane | T0 | 10:20 to 11:20 | wave 1 |
| T4 | desk screens | local lane | T0 | 10:20 to 11:20 | wave 1 |
| T5 | buyer chat | local lane | T3 and T4 merged | 11:30 to 13:30 | wave 2 |
| T6 | playbook compiler | local lane, beside T3 | T0 | 10:20 to 11:30; live runs before lunch and at 15:00 | wave 1 |
| T6b | compiler approval on the real engine | local lane | T1, T2, T3 and T6 merged | about 30 minutes after those merges | wave 2 |
| T4, round 2 | desk on the real functions (item 7) | the T4 lane, after merging `main` into it | T1, T2 and T3 merged (and T6 when it is in `main`; T7's panels at the 14:00 pass) | about 15 minutes | wave 2 |
| T7 | replay and metrics | local lane | T1, T2 and T3 merged | as soon as they are merged (about 12:00) to 13:30 | wave 2 |
| P | presenter stage: the desk with the phones or the compiler column of each beat in one tab, story rail, personas, Play | local lane | T4 round 2 and T5 merged | 45 minutes, from about 13:30 | wave 3 |
| V | buyer voice reply: record or play a sample note, transcribed, same decision path | local lane | T5 merged | 45 minutes, from about 13:30 | wave 3 |
| C | live voice call with the buyer: the agent asks and listens, the same decision path decides | local lane | T5 merged | 50 minutes, from about 13:30 | wave 3 |
| Q | try it on your own phone: QR, `/try`, public-link guard | local lane | T5 and T6b merged (C for the call button) | 40 minutes, from about 13:30 | wave 3 |
| H | hub rider app: the decision per parcel on the rider's phone | local lane | T3, T4 round 2 and T5 merged | 40 minutes, from about 13:30 | wave 3 |
| L | landing page with the desk's live floor and counts | local lane | T4 round 2 and T7 merged | 35 minutes, from about 14:00 | wave 3 |
| T8 | seller appeal pack | local lane | T3 and T4 merged | 13:30 to 15:00, only if T5, T6b and T7 are merged | wave 3 |
| R | red team | local lane or Codex Cloud | T5, T6 and T6b merged | 13:30 to 15:00, only if T5, T6b and T7 are merged | wave 3 |
| W | Codex usage log | one Codex thread from the day's records | everything merged | 15:00 to 15:20 | thread |

Every card is written so that it can be pasted as the task in Codex, on a laptop or in Codex Cloud, as it is. Every card passes
`npm run gate -- <card>` before it is merged; the director runs the gate again outside Codex and keeps its output in a log.
Replace nothing; add the task-specific context Codex asks for in the prompt instead of changing the card.
