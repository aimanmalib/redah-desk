import type { Db } from "../db";
import { now } from "../lib/clock";
import type { PublicConfig } from "./config";

export function assignVisitor(
  db: Db,
  visitor: string,
  { orders, max_visitors }: Pick<PublicConfig, "orders" | "max_visitors">,
): string | null {
  if (!orders.length) return null;
  return db
    .transaction(() => {
      db.exec(`
      CREATE TABLE IF NOT EXISTS try_visitors (
        cookie_id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL UNIQUE,
        assigned_at TEXT NOT NULL
      )
    `);
      const existing = db
        .prepare<[string], { order_id: string }>(
          "SELECT order_id FROM try_visitors WHERE cookie_id = ?",
        )
        .get(visitor);
      if (existing && orders.includes(existing.order_id))
        return existing.order_id;

      const count = db
        .prepare<[], { total: number }>(
          "SELECT count(*) AS total FROM try_visitors",
        )
        .get()!.total;
      if (!existing && count >= max_visitors) return null;

      const available = db
        .prepare<[string], { id: string }>(
          `
      SELECT orders.id FROM json_each(?) AS pool
      JOIN orders ON orders.id = pool.value
      WHERE NOT EXISTS (SELECT 1 FROM try_visitors WHERE order_id = orders.id)
      ORDER BY pool.key LIMIT 1
    `,
        )
        .get(JSON.stringify(orders));
      if (!available) return null;

      db.prepare(
        `
      INSERT INTO try_visitors (cookie_id, order_id, assigned_at) VALUES (?, ?, ?)
      ON CONFLICT(cookie_id) DO UPDATE SET order_id = excluded.order_id, assigned_at = excluded.assigned_at
    `,
      ).run(visitor, available.id, now().toISOString());
      return available.id;
    })
    .immediate();
}

export function resetTryVisitors(db: Db): number {
  return db
    .transaction(() => {
      const table = db
        .prepare(
          "SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = 'try_visitors'",
        )
        .get();
      return table ? db.prepare("DELETE FROM try_visitors").run().changes : 0;
    })
    .immediate();
}
