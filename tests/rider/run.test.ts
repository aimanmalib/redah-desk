import { afterEach, beforeEach, expect, test } from "vitest";
import { openDb, type Db } from "../../src/db";
import { writeAudit } from "../../src/engine/audit";
import type { Action, OrderStatus } from "../../src/lib/types";
import { riderChanges } from "../../src/rider/changes";
import { riderRun } from "../../src/rider/run";
import { at, order, proposal } from "../engine/fixtures";

let db: Db;
const district = order.address.district;

beforeEach(() => {
  db = openDb(":memory:");
});
afterEach(() => db.close());

function parcel(id: string, status: OrderStatus, action: Action) {
  const stored = { ...order, id, status };
  db.prepare(
    `INSERT INTO orders (
    id, seller_id, buyer_id, buyer_name, buyer_lang, buyer_phone_masked, address,
    hub_id, items_summary, value_rm, cod, status, promise_date, dispatched_at, created_at
  ) VALUES (
    @id, @seller_id, @buyer_id, @buyer_name, @buyer_lang, @buyer_phone_masked, @address,
    @hub_id, @items_summary, @value_rm, @cod, @status, @promise_date, @dispatched_at, @created_at
  )`,
  ).run({
    ...stored,
    address: JSON.stringify(stored.address),
    cod: Number(stored.cod),
  });
  writeAudit(
    db,
    {
      id,
      at,
      order_id: id,
      order_before: stored,
      disruption_ids: [],
      playbook_id: "flood",
      playbook_version: 1,
      proposal: { ...proposal, order_id: id, action },
      guard_result: { ok: true },
      action_taken: action,
      actor: "agent",
      message_id: null,
    },
    id,
  );
}

test("maps applied actions to rider instructions and sorts hold, redirect, deliver", () => {
  parcel("a", "open", "deliver_as_normal");
  parcel("b", "redirected", "redirect_pickup_point");
  parcel("c", "held", "hold_at_hub");
  parcel("d", "awaiting_buyer", "hold_at_hub");
  parcel("e", "redirected", "redirect_new_address");
  const run = riderRun(db, district);
  expect(run.rows.map(({ id, instruction }) => [id, instruction])).toEqual([
    ["c", "hold"],
    ["d", "wait"],
    ["b", "pickup"],
    ["e", "address"],
    ["a", "deliver"],
  ]);
  expect(run.counts).toEqual({ deliver: 1, hold: 2, redirect: 2 });
});

test("returns an empty run for a district without parcels", () => {
  parcel("a", "open", "deliver_as_normal");
  expect(riderRun(db, "Elsewhere").rows).toEqual([]);
});

test("keeps a followed escalated parcel open with the human hold instruction", () => {
  parcel("a", "open", "deliver_as_normal");
  parcel("z", "escalated", "escalate");
  expect(riderRun(db, district).rows.map(({ id }) => id)).toEqual(["a"]);
  const run = riderRun(db, district, "z");
  expect(run.rows[0]).toMatchObject({
    id: "z",
    instruction: "hold",
    open: true,
    reasonKey: "rider.reason.person",
  });
  expect(run.counts).toEqual({ deliver: 1, hold: 0, redirect: 0 });
  expect(riderRun(db, "Elsewhere", "z").rows).toEqual([]);
});

test("marks a held parcel when its buyer replies without changing the instruction", () => {
  parcel("held", "held", "hold_at_hub");
  const before = riderRun(db, district).rows;
  db.prepare(
    `INSERT INTO messages (id, order_id, direction, locale, at, intent, place)
    VALUES ('answer', 'held', 'in', 'ms', ?, 'relocated', 'SK Parit Mahang')`,
  ).run(at);
  const after = riderRun(db, district).rows;
  expect(after[0]).toMatchObject({
    instruction: "hold",
    reply: { intent: "relocated", place: "SK Parit Mahang" },
  });
  const changed = riderChanges(before, after, new Set());
  expect([...changed]).toEqual(["held"]);
  expect(riderChanges(after, after, changed)).toEqual(changed);
});
