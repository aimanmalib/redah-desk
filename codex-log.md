# Codex build log

5 December 2026, Malaysia time (UTC+08:00). The snapshot covers records from 10:00 through 14:55, excluding the run preparing this refresh.

The team lead set the direction, scope and demo. A supervisor dispatched cards to local Git worktrees, ran the gate Codex wrote, and merged green branches. The gate checked formatting, types, tests, builds, required files and a clean worktree.

## Task cards

| Card | Started | Finished | Lane | Machine | Account | Branch | Last card commit (MYT) | Merge commits (MYT) | Test files added | Retries | First failure line of each RED gate run |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | ---: | ---: | --- |
| T0 | 10:06 | 14:43 | main-T0 | Local build laptop |  | `main` | `0f0a3b6` 14:40 |  | 3 | 1 | RED · packages changed on main: run npm ci, then the gate again<br>RED · npm run verify failed.<br>RED · npm run verify failed.<br>RED · npm run verify failed. |
| T3 | 10:13 | 11:54 | T3 | Local build laptop |  | `T3` | `3c76401` 11:52 | `5e66972` 10:24<br>`06a316f` 10:29<br>`61ac978` 10:39<br>`e6ac2c3` 11:07<br>`4341122` 11:58 | 6 | 0 |  |
| T6 | 10:13 | 12:54 | T6 | Local build laptop |  | `T6` | `59a0501` 12:52 | `6826e67` 10:25<br>`ad58721` 12:55 | 5 | 0 |  |
| T2 | 10:13 | 10:20 | T2 | Local build laptop |  | `T2` | `2c7359b` 10:18 | `3f943aa` 10:22 | 3 | 1 | RED · packages changed on main: run npm ci, then the gate again |
| T1 | 10:13 | 10:38 | T1 | Local build laptop |  | `T1` | `a389b2c` 10:36 | `4cf8bf1` 10:23<br>`48a93fe` 10:39 | 6 | 0 |  |
| T4 | 10:13 | 13:55 | T4, T4u9 | Local build laptop |  | `T4`, `T4u9` | `b247fe1` 13:49 | `e54162e` 10:44<br>`59f4e42` 10:59<br>`d09e51e` 11:47<br>`ed2a63b` 12:49<br>`977cd78` 13:21<br>`bfd467d` 13:31<br>`dfa7e86` 13:32<br>`2007bb0` 13:40<br>`f8d3da6` 13:59 | 9 | 1 | RED · npm run build failed. |
| T6b | 10:26 | 10:43 | T6b | Local build laptop |  | `T6b` | `e494921` 10:41 | `29a952f` 10:44 | 2 | 2 | RED · npm run verify failed.<br>RED · npm run verify failed.<br>RED · npm run verify failed. |
| T7 | 10:26 | 12:04 | T7 | Local build laptop |  | `T7` | `5f1d977` 12:01 | `975ff2c` 10:37<br>`625473b` 11:57<br>`fa68a66` 12:08 | 6 | 0 |  |
| T5 | 10:47 | 14:00 | T5 | Local build laptop |  | `T5` | `b2f8e96` 13:47 | `5f10a63` 10:57<br>`ce9adb7` 11:49<br>`0b10119` 12:04<br>`541be87` 14:04 | 4 | 2 | RED · npm run verify failed. |
| V | 10:59 | 11:11 | V | Local build laptop |  | `V` | `f889529` 11:08 | `bf679fa` 11:12 | 1 | 0 |  |
| C | 10:59 | 12:11 | C | Local build laptop |  | `C` | `93121ad` 12:03 | `e578e5a` 11:15<br>`07ed31b` 12:19 | 3 | 0 |  |
| Q | 10:59 | 14:29 | Q | Local build laptop |  | `Q` | `ae1a64e` 14:24 | `407d305` 11:19<br>`b70d750` 14:31 | 3 | 0 |  |
| P | 11:04 | 11:29 | P | Local build laptop |  | `P` | `ee6c588` 11:24 | `9ab6828` 11:33 | 2 | 0 |  |
| H | 11:06 | 13:00 | H | Local build laptop |  | `H` | `61691c6` 12:56 | `0724ad7` 11:17<br>`0f18439` 13:03 | 1 | 0 |  |
| L | 11:08 | 14:37 | L | Local build laptop |  | `L` | `ff4d580` 14:33 | `0931280` 11:22<br>`bd55b9f` 13:34<br>`1e4acd7` 14:27<br>`082f089` 14:39 | 2 | 0 |  |
| T8 | 11:14 | 13:06 | T8 | Local build laptop |  | `T8` | `df6b3ee` 13:03 | `df0548a` 11:23 | 1 | 1 |  |
| R | 11:22 | 14:03 | R | Local build laptop |  | `R` | `fac3f23` 13:59 | `41d2797` 11:35<br>`c8ecc2c` 14:09 | 10 | 0 |  |
| U1 | 12:00 | 12:17 | U1 | Local build laptop |  | `U1` | `f5e96f6` 12:13 | `97c0cca` 12:22 | 2 | 1 | RED · npm run verify failed. |
| U6 | 12:00 | 12:10 | U6 | Local build laptop |  | `U6` | `c30d7bb` 12:05 | `21ce845` 12:18 | 1 | 0 |  |
| U7 | 12:00 | 12:10 | U7 | Local build laptop |  | `U7` | `2933eb6` 12:04 | `a898c93` 12:17 | 1 | 0 |  |
| U8 | 12:06 | 12:15 | U8 | Local build laptop |  | `U8` | `de42748` 12:11 | `1e79289` 12:21 | 3 | 0 |  |
| U2 | 12:23 | 12:31 | U2 | Local build laptop |  | `U2` | `5d7ce00` 12:25 | `b7935bd` 12:34 | 1 | 0 |  |
| U4 | 12:23 | 14:53 | U4 | Local build laptop |  | `U4` | `ef5af6e` 14:49 | `9fea9ae` 12:50<br>`0cc182c` 14:53 | 2 | 0 |  |
| U5 | 12:23 | 12:37 | U5 | Local build laptop |  | `U5` | `7d7f161` 12:27 | `dae37b2` 12:52 | 1 | 1 | RED · npm run verify failed. |
| U3 | 12:54 | 13:02 | U3 | Local build laptop |  | `U3` | `6122217` 12:56 | `239828d` 13:06 | 1 | 0 |  |
| U9 | 13:34 | 13:50 | U9 | Local build laptop |  | `U9` | `7a8263b` 13:43 | `b4e64d6` 13:51 | 4 | 0 |  |
| U10 | 13:37 | 14:17 | U10 | Local build laptop |  | `U10` | `74c8740` 14:13 | `9a5cc3c` 14:03<br>`2677c06` 14:17 | 1 | 0 |  |
| U11 | 13:37 | 14:01 | U11 | Local build laptop |  | `U11` | `eaa8ff4` 13:58 | `e2b7082` 14:06 | 1 | 2 | RED · npm run verify failed.<br>RED · npm run verify failed. |
| U12 | 13:37 | 14:53 | U12 | Local build laptop |  | `U12` | `bf9f5e1` 14:50 | `a6bf69f` 14:08<br>`a6fdb6e` 14:21<br>`2cd7663` 14:44<br>`15cea28` 14:55 | 1 | 1 | RED · npm run verify failed. |
| W | 14:23 | 14:36 | W | Local build laptop |  | `W` | `b9d5b48` 14:32 | `f360eff` 14:38 | 0 | 0 |  |
| S | 14:23 | 14:27 | S | Local build laptop |  | `S` | `a31aaf6` 14:24 | `2a89d04` 14:29 | 0 | 1 | RED · Pass an existing card ID to the gate. |

Start and finish come from the first and last lane attempts. Git supplies commit times and card branch integration times. The merge total excludes merges of main back into a lane. Test files added counts new test paths in the attributed commits, including acceptance files. The suite total below counts individual cases from the latest completed test summary in the gate log.

Matched sessions ran in local worktrees. The session metadata does not label the accounts as event or member, so the account cells are blank.

The gate log contains 17 RED results. One RED result, `Git working tree is not clean.`, has no confirmed card in the interleaved output. The lane log also returned T5 and T8 for producing no new commit.

The chart records successful gates as `passed` and failed or interrupted attempts as `sent_back`. The supervisor stopped the T5 retry after its change landed and restarted P after a PostCSS fix. The S retry passed under the T0 gate, as recorded in the supervisor’s lane status. No lane log contains a quota wait.

## Totals

| Task cards | Codex runs | Sent back | Merge commits | Tests | Tokens | Retries | RED gate runs | Test files added |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 31 | 90 | 17 | 61 | 304 | 6,471,907 | 14 | 17 | 86 |

Retries count logged attempts numbered above one. Each run’s token count comes from the final Codex CLI usage line in its lane log. The total sums the available CLI counts, and the chart leaves runs without a usage line blank.

## Playbook compiler (T6)

The first live bulletin compile reached a green suite in 97.778 seconds (1.62963 minutes), with 85/85 tests passing. The compiler then registered the playbook disabled and committed it on its own branch.

| SDK session start (MYT) | Seconds through last compile event | Tests |
| --- | ---: | ---: |
| 10:26 | 98.339 | 85/85 |
| 12:42 | 105.644 | 247/247 |
| 14:35 | 135.7 | 322/322 |

The first two rows use wall-clock starts from the compiler SDK sessions and durations and test counts from the compile events. The team supplied the 14:35 rehearsal figures. The demo database was readable at refresh time and its compile event table was empty.

## Models

| Model recorded by Codex | Lane runs | Tokens |
| --- | ---: | ---: |
| `gpt-6.2-sol` | 90 | 6,471,907 |

| Runtime role | Configured model |
| --- | --- |
| Bulletin normalisation | `gpt-5.4-mini` |
| Buyer reply classification | `gpt-5.4-mini` |
| Audio transcription | `gpt-4o-mini-transcribe` |
| Live buyer call | `gpt-realtime-2.1` |
| Playbook compiler (Codex SDK) | `gpt-6.2-sol` |
