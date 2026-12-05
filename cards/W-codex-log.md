# W: Codex usage log (one Codex thread at 15:00, from the records the day leaves behind)

The lanes run in parallel for the team lead from one laptop, so nobody keeps this log by hand during the build. Four records exist anyway: the git history (one branch per card,
with commit and merge times), the gate log the director appends to outside the repository (`~/gate-log.txt`: time, card, then
`GREEN` or `RED:` with each failure), the lane log (`~/.orkestra/log.tsv`: one line per Codex run with its time, lane, status and
attempt), and the Codex session files (`~/.codex/sessions/`, plus `~/.codex-<name>/sessions/` for a lane that ran on a team
member's account, with token counts).

Use only today's records: the gate log lines dated today, the session files under today's date folder
(`~/.codex/sessions/YYYY/MM/DD/`), and for the first live compile the `compile_events` rows in `~/redah-compile/.data/redah.db`.
Write `codex-log.md` in the repository root from those records, in a worktree of its own (the desk may be compiling in
`main`). One row per card: card id, started, finished, local lane or Codex Cloud, branch and merge commit, tests added, retries, gate runs that printed RED with the first line of each (what the gate
caught), and for T6 the minutes from bulletin to green run (from the `compile_events` rows of the first live run). Then the totals
(cards, merges, tests, retries, RED gate runs, tokens) for the writeup section "How Codex was used". Nothing estimated: a value the
records do not hold is left blank. Record the machine of each lane and whether it ran on the event account or a member's (write `event` or `member` only);
never open `auth.json` or anything under `~/.codex*` except `sessions/`, never use a session that started before 10:00 today, and
never write an e-mail address, account id, user name or home-folder path. Add a short table "Models": each model name the session files record, with its
number of sessions and tokens, and the models the product itself calls at run time as `config/models.json` names them (judges
ask which models did what). Then fill the README section "How Codex was
used" from this log and change nothing else in the README. Commit both files.

During the day the director takes four screenshots: the parallel lanes running, one review, the compiler run, the green test run.
