import type { Db } from "../db";
import type { Address, AuditEntry, Order } from "../lib/types";

type OrderRow = Omit<Order, "address" | "cod"> & {
  address: string;
  cod: number;
};
type AuditRow = Omit<
  AuditEntry,
  "disruption_ids" | "order_before" | "proposal" | "guard_result"
> & {
  disruption_ids: string;
  order_before: string;
  proposal: string;
  guard_result: string;
};
type OrderChanges = Partial<
  Pick<Order, "status" | "promise_date" | "address" | "pickup_point_id">
>;

function decodeOrder(row: OrderRow): Order {
  return {
    ...row,
    address: JSON.parse(row.address) as Address,
    cod: Boolean(row.cod),
  };
}

export function affectedOrders(db: Db, districts: readonly string[]): Order[] {
  if (districts.length === 0) return [];
  const rows = db
    .prepare<unknown[], OrderRow>(
      `
    SELECT * FROM orders
    WHERE status NOT IN ('delivered', 'failed', 'escalated')
      AND json_extract(address, '$.district') IN (SELECT value FROM json_each(?))
    ORDER BY id
  `,
    )
    .all(JSON.stringify(districts));
  return rows.map(decodeOrder);
}

export function orderById(db: Db, id: string): Order | null {
  const row = db
    .prepare<[string], OrderRow>("SELECT * FROM orders WHERE id = ?")
    .get(id);
  return row ? decodeOrder(row) : null;
}

export function updateOrder(db: Db, id: string, changes: OrderChanges): void {
  db.prepare(
    `
    UPDATE orders SET
      status = COALESCE(@status, status),
      promise_date = COALESCE(@promise_date, promise_date),
      address = COALESCE(@address, address),
      pickup_point_id = CASE WHEN @setPickupPoint THEN @pickupPoint ELSE pickup_point_id END
    WHERE id = @id
  `,
  ).run({
    id,
    status: changes.status ?? null,
    promise_date: changes.promise_date ?? null,
    address:
      changes.address === undefined ? null : JSON.stringify(changes.address),
    setPickupPoint: Number(changes.pickup_point_id !== undefined),
    pickupPoint: changes.pickup_point_id ?? null,
  });
}

export function orderWithAudit(
  db: Db,
  id: string,
): { order: Order; audit: AuditEntry[] } | null {
  const order = orderById(db, id);
  if (!order) return null;
  const rows = db
    .prepare<[string], AuditRow>(
      `
    SELECT id, at, order_id, disruption_ids, order_before, playbook_id,
      playbook_version, proposal, guard_result, action_taken, actor, message_id
    FROM audit_entries WHERE order_id = ? ORDER BY julianday(at), rowid
  `,
    )
    .all(id);
  const audit: AuditEntry[] = rows.map((row) => ({
    ...row,
    disruption_ids: JSON.parse(
      row.disruption_ids,
    ) as AuditEntry["disruption_ids"],
    order_before: JSON.parse(row.order_before) as Order,
    proposal: JSON.parse(row.proposal) as AuditEntry["proposal"],
    guard_result: JSON.parse(row.guard_result) as AuditEntry["guard_result"],
  }));
  return { order, audit };
}
