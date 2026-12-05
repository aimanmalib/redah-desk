import type { Db } from "../db";
import { statement } from "./statements";
import type { Order, Proposal } from "../lib/types";
import { dayMs, localDate } from "./calendar";

interface HoldEntry {
  at: string;
  order_before: string;
  playbook_id: string;
  playbook_version: number;
}

export function isHeld(order: Order): boolean {
  return order.status === "held" || order.status === "awaiting_buyer";
}

export function holdEntry(db: Db, order: Order): HoldEntry | undefined {
  if (!isHeld(order)) return;
  return statement(
    db,
    `
    SELECT at, order_before, playbook_id, playbook_version FROM audit_entries
    WHERE order_id = ? AND action_taken = 'hold_at_hub'
    AND json_extract(order_before, '$.status') NOT IN ('held', 'awaiting_buyer')
    ORDER BY rowid DESC LIMIT 1
  `,
  ).get(order.id) as HoldEntry | undefined;
}

export function holdOwner(
  db: Db,
  order: Order,
): Pick<HoldEntry, "playbook_id" | "playbook_version"> | undefined {
  if (!isHeld(order)) return;
  return statement(
    db,
    `
    SELECT playbook_id, playbook_version FROM audit_entries
    WHERE order_id = ? AND action_taken = 'hold_at_hub'
    ORDER BY rowid DESC LIMIT 1
  `,
  ).get(order.id) as
    Pick<HoldEntry, "playbook_id" | "playbook_version"> | undefined;
}

export function dayActions(db: Db, orderId: string, time: Date): number {
  const date = localDate(time);
  const start = new Date(`${date}T00:00:00+08:00`).toISOString();
  const end = new Date(Date.parse(start) + dayMs).toISOString();
  return (
    statement(
      db,
      `
    SELECT COUNT(*) AS count FROM audit_entries
    WHERE order_id = ? AND at >= ? AND at < ?
  `,
    ).get(orderId, start, end) as { count: number }
  ).count;
}

export function sameDecision(
  db: Db,
  order: Order,
  hash: string,
  proposal: Proposal,
): boolean {
  const last = statement(
    db,
    `
    SELECT input_hash FROM audit_entries WHERE order_id = ? ORDER BY rowid DESC LIMIT 1
  `,
  ).get(order.id) as { input_hash: string | null } | undefined;
  const timedOut =
    order.status === "awaiting_buyer" &&
    proposal.action === "hold_at_hub" &&
    proposal.status === "held";
  return last?.input_hash === hash && !timedOut;
}

export function originalPromise(db: Db, order: Order): string {
  const first = statement(
    db,
    `
    SELECT json_extract(order_before, '$.promise_date') AS promise_date
    FROM audit_entries WHERE order_id = ? ORDER BY rowid LIMIT 1
  `,
  ).get(order.id) as { promise_date: string } | undefined;
  return first?.promise_date ?? order.promise_date;
}
