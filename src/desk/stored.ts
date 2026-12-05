import { readFileSync } from "node:fs";
import { join } from "node:path";
import { decisionPath } from "../compiler/files";
import { getRun } from "../compiler/store";
import type { Db } from "../db";
import type {
  AuditEntry,
  DisruptionRecord,
  Message,
  Order,
} from "../lib/types";
import type { ListedPlaybook } from "../playbooks/registry";

type RecordRow = Omit<DisruptionRecord, "source_refs" | "evidence"> & {
  source_refs: string;
  evidence: string | null;
};

export function recordsById(db: Db, ids: string[]): DisruptionRecord[] {
  if (ids.length === 0) return [];
  const rows = db
    .prepare<[string], RecordRow>(
      "SELECT * FROM disruption_records WHERE id IN (SELECT value FROM json_each(?))",
    )
    .all(JSON.stringify(ids));
  const records = new Map(
    rows.map((row) => [
      row.id,
      {
        ...row,
        source_refs: JSON.parse(row.source_refs),
        evidence: row.evidence ? JSON.parse(row.evidence) : null,
      } as DisruptionRecord,
    ]),
  );
  return ids.flatMap((id) => records.get(id) ?? []);
}

export function latestBulletin(db: Db) {
  const signal = db
    .prepare<[], { id: string; raw: string }>(
      `SELECT id, raw FROM signals WHERE source = 'bulletin'
     ORDER BY julianday(fetched_at) DESC, rowid DESC LIMIT 1`,
    )
    .get();
  if (!signal) return null;
  const ids = db
    .prepare<[string], { id: string }>(
      `SELECT id FROM disruption_records
     WHERE ? IN (SELECT value FROM json_each(source_refs)) ORDER BY rowid`,
    )
    .all(signal.id);
  const records = recordsById(
    db,
    ids.map(({ id }) => id),
  ).filter(({ status }) => status !== "expired");
  return {
    sourceId: signal.id,
    text: signal.raw,
    records,
    recorded: records.some(({ created_by }) => created_by === "recorded run"),
  };
}

export function approvalSource(
  db: Db,
  bulletin: NonNullable<ReturnType<typeof latestBulletin>>,
  playbook: ListedPlaybook,
): string | null {
  if (playbook.meta.citations.includes(bulletin.sourceId))
    return bulletin.sourceId;
  // The compiler also preserves the verbatim input in its decision entry.
  let decision: string;
  try {
    decision = readFileSync(
      join(/*turbopackIgnore: true*/ process.cwd(), decisionPath(playbook.id)),
      "utf8",
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
  const quoted = decision
    .split(/\r?\n/)
    .filter((line) => line.startsWith("> "))
    .map((line) => line.slice(2))
    .join("\n")
    .trim();
  if (!quoted || quoted !== bulletin.text.replaceAll("\r\n", "\n").trim())
    return null;
  const matching = db
    .prepare<[string], { id: string }>(
      `SELECT id FROM signals WHERE source = 'bulletin'
     AND trim(replace(raw, char(13) || char(10), char(10)), char(10) || char(13) || ' ') = ? LIMIT 2`,
    )
    .all(quoted);
  return matching.length === 1 ? matching[0].id : null;
}

export function latestRun(db: Db, id?: string) {
  const row = id
    ? { id }
    : db
        .prepare<[], { id: string }>(
          "SELECT id FROM compile_runs ORDER BY rowid DESC LIMIT 1",
        )
        .get();
  return row && getRun(db, row.id);
}

type MessageRow = Omit<Message, "template_vars" | "evacuation_centre"> & {
  template_vars: string | null;
  evacuation_centre: number | null;
};

export function orderMessages(db: Db, orderId: string): Message[] {
  return messagesByOrder(db, [orderId]).get(orderId) ?? [];
}

export function messagesByOrder(db: Db, ids: string[]) {
  const groups = new Map<string, Message[]>();
  const rows = db
    .prepare<[string], MessageRow>(
      `SELECT * FROM messages WHERE order_id IN (SELECT value FROM json_each(?))
       ORDER BY order_id, julianday(at), rowid`,
    )
    .all(JSON.stringify(ids));
  for (const row of rows) {
    const messages = groups.get(row.order_id) ?? [];
    messages.push({
      ...row,
      template_vars: row.template_vars ? JSON.parse(row.template_vars) : null,
      evacuation_centre:
        row.evacuation_centre === null ? null : Boolean(row.evacuation_centre),
    });
    groups.set(row.order_id, messages);
  }
  return groups;
}

export function auditRevisions(
  order: Order,
  ordered: (AuditEntry & { rowid: number })[],
  messages: Message[],
) {
  let statusIndex = -1;
  let changedRowid = 0;
  for (const [index, entry] of ordered.entries()) {
    const after = ordered[index + 1]?.order_before ?? order;
    const before = entry.order_before;
    if (before.status !== after.status) statusIndex = index;
    if (
      before.status !== after.status ||
      before.promise_date !== after.promise_date ||
      before.address.line !== after.address.line ||
      before.pickup_point_id !== after.pickup_point_id
    )
      changedRowid = entry.rowid;
  }
  const statusEntry = ordered[statusIndex];
  const prior = ordered[statusIndex - 1];
  const previousMessage = messages.findLastIndex(
    ({ id }) => id === prior?.message_id,
  );
  const replyCausedStatus =
    statusEntry &&
    messages.some(
      (message, index) =>
        message.direction === "in" &&
        message.intent &&
        Date.parse(message.at) <= Date.parse(statusEntry.at) &&
        (!prior ||
          Date.parse(message.at) > Date.parse(prior.at) ||
          (previousMessage >= 0 && index > previousMessage)),
    );
  return {
    entry: ordered.at(-1),
    statusEntry,
    changedRowid,
    replyCausedStatus,
  };
}
