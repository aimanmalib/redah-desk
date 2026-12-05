import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Db } from "../db";
import { now } from "../lib/clock";
import { command } from "./commands";
import { playbookPaths } from "./input";
import { getRun, journal } from "./store";

export interface ReplanResult {
  replanned_order_ids: string[];
  replanned_count: number;
  promise_moved_count: number;
}

export interface AcceptanceResult {
  ok: boolean;
  output: string;
}

export interface Replanner {
  accept(): Promise<AcceptanceResult>;
  setEnabled(id: string, on: boolean): Promise<void>;
  replan(orderIds: string[]): Promise<ReplanResult>;
}

export async function runAcceptance(
  root = process.cwd(),
): Promise<AcceptanceResult> {
  return command(root, "npm", ["run", "accept"], { test: true });
}

function engineMissing(): Promise<never> {
  return Promise.reject(new Error("engine not merged yet"));
}

export const enginePending: Replanner = {
  accept: engineMissing,
  setEnabled: engineMissing,
  replan: engineMissing,
};

const acceptanceNames = [
  "Hold affected orders and notify only when the promise moves",
  "Leave orders outside the affected district alone",
  "Ignore expired records",
  "Avoid duplicate actions and messages",
  "Enforce the fixed action menu and money rule",
];

function hasAcceptanceFile(root: string, id: string) {
  const directory = join(root, "tests/acceptance");
  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".test.ts"))
    .some((entry) => {
      const source = readFileSync(join(entry.parentPath, entry.name), "utf8");
      return source.includes(`"${id}"`) || source.includes(`'${id}'`);
    });
}

export function affectedOrderIds(db: Db, type: string) {
  const rows = db
    .prepare(
      `SELECT DISTINCT orders.id FROM orders
    JOIN disruption_records AS records
      ON json_extract(orders.address, '$.district') = records.district
      AND json_extract(orders.address, '$.state') = records.state
    WHERE records.type = ? AND records.status = 'active'
      AND julianday(records.expires_at) > julianday(?)
      AND julianday(records.starts_at) <= julianday(?)
      AND orders.status NOT IN ('delivered', 'failed', 'escalated')
    ORDER BY orders.id`,
    )
    .all(type, now().toISOString(), now().toISOString()) as { id: string }[];
  return rows.map(({ id }) => id);
}

export async function approve(
  db: Db,
  runId: string,
  replanner: Replanner,
  root = process.cwd(),
) {
  const run = getRun(db, runId);
  if (!run || run.status !== "green")
    throw new Error("A green compile is required");
  const start = performance.now();
  const log = journal(
    db,
    runId,
    () => (run.elapsed_ms ?? 0) + Math.round(performance.now() - start),
  );
  const accepted = await acceptPlaybook(root, run.playbook_id, replanner, log);
  if (!accepted) throw new Error("Acceptance tests failed");
  const ids = affectedOrderIds(db, run.record_type);
  await replanner.setEnabled(run.playbook_id, true);
  log.add("enable", `Enabled ${run.playbook_id}`);
  try {
    const result = await replanner.replan(ids);
    db.prepare(
      `UPDATE compile_runs SET replanned_order_ids = ?, replanned_count = ?,
      promise_moved_count = ? WHERE id = ?`,
    ).run(
      JSON.stringify(result.replanned_order_ids),
      result.replanned_count,
      result.promise_moved_count,
      runId,
    );
    log.add(
      "replan",
      `Replanned ${result.replanned_count} orders; moved ${result.promise_moved_count} promise dates`,
    );
    return { run_id: runId, playbook_id: run.playbook_id, ...result };
  } catch (error) {
    log.add("replan", String(error), "failed");
    throw error;
  }
}

async function acceptPlaybook(
  root: string,
  id: string,
  replanner: Replanner,
  log: ReturnType<typeof journal>,
) {
  try {
    playbookPaths(id);
    if (!hasAcceptanceFile(root, id))
      throw new Error(`No acceptance test names ${id}`);
    const result = await replanner.accept();
    for (const [index, name] of acceptanceNames.entries()) {
      const key = `b${index + 1}`;
      const line = result.output
        .split("\n")
        .find((line) => line.includes(`${key}.`) || line.includes(`${key} `));
      const status =
        result.ok || line?.includes("✓")
          ? "passed"
          : line?.includes("×")
            ? "failed"
            : "unverified";
      log.add("acceptance", `${key}. ${name}`, status);
    }
    if (!result.ok)
      log.add(
        "acceptance",
        result.output || "Acceptance tests failed",
        "failed",
      );
    return result.ok;
  } catch (error) {
    const message =
      (error as NodeJS.ErrnoException).code === "ENOENT"
        ? `No acceptance test names ${id}`
        : String(error);
    log.add("acceptance", message, "failed");
    throw new Error(message);
  }
}

export function latestApproval(db: Db) {
  const row = db
    .prepare(
      `SELECT r.id FROM compile_runs r JOIN compile_events e ON r.id = e.run_id
    WHERE e.kind = 'replan' AND e.status = 'passed' ORDER BY e.rowid DESC LIMIT 1`,
    )
    .get() as { id: string } | undefined;
  if (!row) return null;
  const {
    id,
    playbook_id,
    replanned_order_ids,
    replanned_count,
    promise_moved_count,
  } = getRun(db, row.id)!;
  return {
    run_id: id,
    playbook_id,
    replanned_order_ids,
    replanned_count,
    promise_moved_count,
  };
}
