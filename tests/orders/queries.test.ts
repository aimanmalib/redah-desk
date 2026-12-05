import { afterEach, beforeEach, expect, test } from "vitest";
import { openDb } from "../../src/db";
import type { AuditEntry, Order } from "../../src/lib/types";
import {
  affectedOrders,
  orderById,
  orderWithAudit,
  updateOrder,
} from "../../src/orders/queries";
import { seedOrders } from "../../src/orders/seed";

let db: ReturnType<typeof openDb>;
let order: Order;

beforeEach(() => {
  db = openDb(":memory:");
  [order] = seedOrders(db, 42);
});
afterEach(() => db.close());

test("affected orders omit terminal and escalated orders and accept an empty list", () => {
  const district = order.address.district;
  for (const status of ["delivered", "failed", "escalated"] as const) {
    updateOrder(db, order.id, { status });
    expect(
      affectedOrders(db, [district]).find(({ id }) => id === order.id),
    ).toBeUndefined();
  }
  updateOrder(db, order.id, { status: "held" });
  expect(
    affectedOrders(db, [district]).find(({ id }) => id === order.id)?.status,
  ).toBe("held");
  expect(affectedOrders(db, [])).toEqual([]);
});

test("updates round-trip, preserve omitted fields, and create no audit entries", () => {
  const changes = {
    status: "redirected",
    promise_date: "2026-12-10",
    address: { ...order.address, line: "No. 5" },
    pickup_point_id: "pp-1",
  } as const;
  updateOrder(db, order.id, changes);
  expect(orderById(db, order.id)).toEqual({ ...order, ...changes });
  updateOrder(db, order.id, { pickup_point_id: null });
  expect(orderWithAudit(db, order.id)).toEqual({
    order: { ...order, ...changes, pickup_point_id: null },
    audit: [],
  });
  expect(orderById(db, "missing")).toBeNull();
  expect(orderWithAudit(db, "missing")).toBeNull();
});

test("audit entries decode JSON and sort by time, then insertion order", () => {
  const later = auditEntry("later", "2026-01-02T00:00:00Z");
  const earlier = auditEntry("earlier", "2026-01-01T00:00:00Z");
  const sameTime = auditEntry("after-earlier", earlier.at);
  const insert = db.prepare(`INSERT INTO audit_entries
    (id, at, order_id, disruption_ids, order_before, playbook_id, playbook_version,
     proposal, guard_result, action_taken, actor, message_id)
    VALUES (@id, @at, @order_id, @disruption_ids, @order_before, @playbook_id,
     @playbook_version, @proposal, @guard_result, @action_taken, @actor, @message_id)`);
  for (const entry of [later, earlier, sameTime]) {
    insert.run({
      ...entry,
      disruption_ids: JSON.stringify(entry.disruption_ids),
      order_before: JSON.stringify(entry.order_before),
      proposal: JSON.stringify(entry.proposal),
      guard_result: JSON.stringify(entry.guard_result),
    });
  }
  expect(orderWithAudit(db, order.id)?.audit).toEqual([
    earlier,
    sameTime,
    later,
  ]);
});

function auditEntry(id: string, at: string): AuditEntry {
  return {
    id,
    at,
    order_id: order.id,
    disruption_ids: ["d-1"],
    order_before: order,
    playbook_id: "flood",
    playbook_version: 1,
    guard_result: { ok: true },
    proposal: {
      order_id: order.id,
      disruption_ids: ["d-1"],
      action: "hold_at_hub",
      reason_code: "test",
      reason_ms: "Ujian",
      reason_en: "Test",
      needs_buyer_reply: false,
      playbook_id: "flood",
      playbook_version: 1,
    },
    action_taken: "hold_at_hub",
    actor: "agent",
    message_id: null,
  };
}
