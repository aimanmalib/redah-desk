import type { Db } from "../db";
import { latestProposals } from "../engine/audit";
import type { AuditEntry, Order } from "../lib/types";
import { databaseCache } from "./cache";
import { messagesByOrder, recordsById } from "./stored";

type StoredOrder = Omit<Order, "address" | "cod"> & {
  address: string;
  cod: number;
};
type StoredAudit = Omit<
  AuditEntry,
  "disruption_ids" | "order_before" | "proposal" | "guard_result"
> & {
  rowid: number;
  disruption_ids: string;
  order_before: string;
  proposal: string;
  guard_result: string;
};

function readOrders(db: Db, ids: string[]) {
  return db
    .prepare<[string], StoredOrder>(
      "SELECT * FROM orders WHERE id IN (SELECT value FROM json_each(?))",
    )
    .all(JSON.stringify(ids))
    .map((row): Order => ({
      ...row,
      address: JSON.parse(row.address),
      cod: Boolean(row.cod),
    }));
}

function readHistory(db: Db, ids: string[]) {
  const history = new Map<string, (AuditEntry & { rowid: number })[]>();
  const entries = db
    .prepare<[string], StoredAudit>(
      `SELECT rowid, id, at, order_id, disruption_ids, order_before, playbook_id,
        playbook_version, proposal, guard_result, action_taken, actor, message_id
       FROM audit_entries WHERE order_id IN (SELECT value FROM json_each(?))
       ORDER BY rowid`,
    )
    .all(JSON.stringify(ids));
  for (const row of entries) {
    const audit = history.get(row.order_id) ?? [];
    audit.push({
      ...row,
      disruption_ids: JSON.parse(row.disruption_ids),
      order_before: JSON.parse(row.order_before),
      proposal: JSON.parse(row.proposal),
      guard_result: JSON.parse(row.guard_result),
    });
    history.set(row.order_id, audit);
  }
  return history;
}

export const readBook = databaseCache((db) => {
  const proposals = latestProposals(db);
  const ids = proposals.map(({ order_id }) => order_id);
  const orders = new Map(readOrders(db, ids).map((order) => [order.id, order]));
  const history = readHistory(db, ids);
  const messages = messagesByOrder(db, ids);
  const recordIds = new Set<string>();
  for (const audit of history.values())
    for (const { disruption_ids } of audit)
      for (const id of disruption_ids) recordIds.add(id);
  const records = new Map(
    recordsById(db, [...recordIds]).map((record) => [record.id, record]),
  );
  return { proposals, orders, history, messages, records };
});

export function historicalOrders(db: Db, ids: string[]) {
  const firstSnapshots = db
    .prepare<[string], { order_id: string; order_before: string }>(
      `SELECT order_id, order_before FROM (
         SELECT order_id, order_before, row_number() OVER (
           PARTITION BY order_id ORDER BY julianday(at), rowid
         ) AS rank
         FROM audit_entries WHERE order_id IN (SELECT value FROM json_each(?))
       ) WHERE rank = 1`,
    )
    .all(JSON.stringify(ids));
  const before = new Map(
    firstSnapshots.map(({ order_id, order_before }) => [
      order_id,
      JSON.parse(order_before) as Order,
    ]),
  );
  return readOrders(db, ids).map((order) => before.get(order.id) ?? order);
}
