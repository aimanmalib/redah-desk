import promise from "../../config/promise.json";
import type { Db } from "../db";
import { hourMs } from "../engine/calendar";
import type { Order } from "../lib/types";

const deadlineMs = promise.buyer_reply_hours * hourMs;

export function openQuestion(db: Db, order: Order, time: Date): number | null {
  if (order.status !== "awaiting_buyer" && order.status !== "held") return null;
  const row = db
    .prepare<[string], { rowid: number; at: string }>(
      `
    SELECT rowid, at FROM messages
    WHERE order_id = ? AND direction = 'out' AND template_id = 'ask_still_here'
    ORDER BY rowid DESC LIMIT 1
  `,
    )
    .get(order.id);
  if (!row || time.getTime() - Date.parse(row.at) >= deadlineMs) return null;
  const answered = db
    .prepare(
      `
    SELECT 1 FROM messages WHERE order_id = ? AND rowid > ? AND direction = 'in'
    AND intent IN ('still_here', 'relocated') LIMIT 1
  `,
    )
    .get(order.id, row.rowid);
  return answered ? null : row.rowid;
}

export function repeatedUnclear(
  db: Db,
  orderId: string,
  question: number,
): boolean {
  const row = db
    .prepare<[string, number], { count: number }>(
      `
    SELECT COUNT(*) AS count FROM messages
    WHERE order_id = ? AND rowid > ? AND direction = 'in' AND intent = 'unclear'
  `,
    )
    .get(orderId, question);
  return (row?.count ?? 0) >= 2;
}

export function timedOutOrders(db: Db, time: Date): string[] {
  const deadline = new Date(time.getTime() - deadlineMs).toISOString();
  return db
    .prepare<[string], { id: string }>(
      `
    SELECT orders.id FROM orders JOIN messages AS question ON question.rowid = (
      SELECT rowid FROM messages
      WHERE order_id = orders.id AND direction = 'out' AND template_id = 'ask_still_here'
      ORDER BY rowid DESC LIMIT 1
    )
    WHERE orders.status = 'awaiting_buyer' AND julianday(question.at) <= julianday(?)
    AND NOT EXISTS (
      SELECT 1 FROM messages WHERE order_id = orders.id AND rowid > question.rowid
      AND direction = 'in' AND intent IN ('still_here', 'relocated')
    )
  `,
    )
    .all(deadline)
    .map(({ id }) => id);
}
