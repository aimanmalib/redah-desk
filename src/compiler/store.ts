import type { ThreadEvent } from "@openai/codex-sdk";
import { randomUUID } from "node:crypto";
import { isAbsolute, relative } from "node:path";
import type { Db } from "../db";
import { now } from "../lib/clock";
import type { CompileEvent, CompileRun, DisruptionType } from "../lib/types";
import { playbookId } from "./input";

export function eventsFor(db: Db, id: string): CompileEvent[] {
  return db
    .prepare("SELECT * FROM compile_events WHERE run_id = ? ORDER BY sequence")
    .all(id) as CompileEvent[];
}

export function getRun(db: Db, id: string): CompileRun | undefined {
  const row = db.prepare("SELECT * FROM compile_runs WHERE id = ?").get(id) as
    | (Omit<CompileRun, "files_changed" | "replanned_order_ids"> & {
        files_changed: string;
        replanned_order_ids: string;
      })
    | undefined;
  return (
    row && {
      ...row,
      files_changed: JSON.parse(row.files_changed),
      replanned_order_ids: JSON.parse(row.replanned_order_ids),
    }
  );
}

export function journal(db: Db, id: string, elapsed: () => number) {
  function add(kind: string, text: string, status = "passed"): number {
    const row = db
      .prepare(
        `INSERT INTO compile_events
      SELECT ?, coalesce(max(sequence), 0) + 1, ?, ?, ?, ?
      FROM compile_events WHERE run_id = ? RETURNING sequence`,
      )
      .get(id, elapsed(), kind, text, status, id) as { sequence: number };
    return row.sequence;
  }
  function update(sequence: number, text: string, status: string) {
    db.prepare(
      `UPDATE compile_events SET text = ?, status = ?, elapsed_ms = ?
      WHERE run_id = ? AND sequence = ?`,
    ).run(text, status, elapsed(), id, sequence);
  }
  return { add, update };
}

function streamJournal(log: ReturnType<typeof journal>, root: string) {
  const rows = new Map<string, number>();
  const clean = (text: string) =>
    text
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replaceAll(root.replaceAll("\\", "/") + "/", "")
      .replaceAll(root + "\\", "")
      .replaceAll(root, "");

  return (event: ThreadEvent) => {
    if (event.type === "turn.failed" || event.type === "error") {
      const message = clean(
        event.type === "error" ? event.message : event.error.message,
      );
      log.add(event.type, message, "failed");
      throw new Error(message);
    }
    if (!("item" in event)) return;
    const { item } = event;
    const completed = event.type === "item.completed";
    if (item.type === "todo_list" || item.type === "command_execution") {
      const text =
        item.type === "todo_list"
          ? item.items
              .map(
                ({ text, completed }) => `[${completed ? "x" : " "}] ${text}`,
              )
              .join("\n")
          : item.command +
            (item.exit_code === undefined ? "" : ` (exit ${item.exit_code})`);
      const status =
        item.type === "command_execution" && item.status === "failed"
          ? "failed"
          : completed
            ? "passed"
            : "running";
      const row = rows.get(item.id);
      if (row === undefined)
        rows.set(item.id, log.add(item.type, clean(text), status));
      else log.update(row, clean(text), status);
    }
    if (completed && item.type === "file_change") {
      for (const { path } of item.changes) {
        const fromRoot = isAbsolute(path) ? relative(root, path) : path;
        log.add(
          item.type,
          fromRoot.replaceAll("\\", "/"),
          item.status === "failed" ? "failed" : "passed",
        );
      }
    }
    if (completed && item.type === "agent_message")
      log.add(item.type, clean(item.text));
  };
}

export function createRun(db: Db, type: DisruptionType) {
  const id = randomUUID();
  const start = performance.now();
  const elapsed = () => Math.round(performance.now() - start);
  db.prepare(
    `INSERT INTO compile_runs (id, playbook_id, record_type, status, started_at)
    VALUES (?, ?, ?, 'running', ?)`,
  ).run(id, playbookId(type), type, now().toISOString());
  const log = journal(db, id, elapsed);

  function finish(
    files: string[],
    tests?: { passed: number; total: number },
    error?: string,
  ) {
    db.prepare(
      `UPDATE compile_runs SET status = ?, finished_at = ?, elapsed_ms = ?,
      tests_passed = ?, tests_total = ?, files_changed = ?, error = ? WHERE id = ?`,
    ).run(
      error === undefined ? "green" : "failed",
      now().toISOString(),
      elapsed(),
      tests?.passed ?? null,
      tests?.total ?? null,
      JSON.stringify(files),
      error ?? null,
      id,
    );
  }

  return {
    id,
    log,
    events: (root: string) => streamJournal(log, root),
    finish,
  };
}
