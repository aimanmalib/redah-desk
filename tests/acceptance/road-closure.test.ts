import { afterEach, beforeEach, expect, it } from "vitest";
import { openDb, type Db } from "../../src/db";
import { addDays, localDate } from "../../src/engine/calendar";
import { runLoop } from "../../src/engine/loop";
import { now, setNow } from "../../src/lib/clock";
import type { Playbook, Proposal } from "../../src/lib/types";
import { orderById } from "../../src/orders/queries";
import { getPlaybook } from "../../src/playbooks/registry";
import { actionEnum } from "../../src/playbooks/types";
import { upsertRecords } from "../../src/signals/store";
import { order, record, at } from "../engine/fixtures";
import promise from "../../config/promise.json";

let db: Db;
let book: Playbook;
const closure = {
  ...record,
  type: "road_closure",
  level: "warning",
  quote: "The highway is closed to freight heading to Klang.",
} as const;
const moved = addDays(
  localDate(Date.parse(closure.expires_at)),
  promise.handling_days,
);

beforeEach(async () => {
  db = openDb(":memory:");
  setNow(at);
  book = await getPlaybook("road-closure");
});

afterEach(() => {
  db.close();
  setNow(null);
});

function addOrder(
  id: string,
  district = order.address.district,
  date = order.promise_date,
) {
  db.prepare(
    `
    INSERT INTO orders (id, seller_id, buyer_id, buyer_name, buyer_lang,
      buyer_phone_masked, address, hub_id, items_summary, value_rm, cod, status,
      promise_date, created_at, dispatched_at)
    VALUES (@id, @seller_id, @buyer_id, @buyer_name, @buyer_lang,
      @buyer_phone_masked, @address, @hub_id, @items_summary, @value_rm, @cod,
      @status, @promise_date, @created_at, @dispatched_at)
  `,
  ).run({
    ...order,
    id,
    cod: Number(order.cod),
    address: JSON.stringify({ ...order.address, district }),
    promise_date: date,
  });
}

it("b1. Hold affected orders and notify only when the promise moves", async () => {
  addOrder("moved");
  const later = addDays(moved, 1);
  addOrder("unchanged", order.address.district, later);
  upsertRecords(db, [closure]);
  expect(await runLoop(db, { playbooks: [book] })).toMatchObject({
    replanned: 2,
    promiseMoved: 1,
  });
  expect(orderById(db, "moved")).toMatchObject({
    status: "held",
    promise_date: moved,
  });
  expect(orderById(db, "unchanged")).toMatchObject({
    status: "held",
    promise_date: later,
  });
  expect(
    db.prepare("SELECT action, needs_buyer_reply FROM proposals").all(),
  ).toEqual(Array(2).fill({ action: "hold_at_hub", needs_buyer_reply: 0 }));
  expect(
    db.prepare("SELECT order_id, template_id FROM messages").all(),
  ).toEqual([{ order_id: "moved", template_id: "new_promise_date" }]);
  expect(db.prepare("SELECT action_taken FROM audit_entries").all()).toEqual(
    Array(2).fill({ action_taken: "hold_at_hub" }),
  );
});

async function expectNoAction() {
  expect(await runLoop(db, { playbooks: [book] })).toMatchObject({
    replanned: 0,
  });
  expect(db.prepare("SELECT * FROM proposals").all()).toEqual([]);
  expect(db.prepare("SELECT * FROM messages").all()).toEqual([]);
  expect(db.prepare("SELECT * FROM audit_entries").all()).toEqual([]);
}

it("b2. Leave orders outside the affected district alone", async () => {
  addOrder("outside", "Petaling");
  upsertRecords(db, [closure]);
  await expectNoAction();
});

it("b3. Ignore expired records", async () => {
  addOrder(order.id);
  upsertRecords(db, [{ ...closure, expires_at: now().toISOString() }]);
  await expectNoAction();
});

it("b4. Avoid duplicate actions and messages", async () => {
  addOrder(order.id);
  upsertRecords(db, [closure]);
  await runLoop(db, { playbooks: [book] });
  expect(await runLoop(db, { playbooks: [book] })).toMatchObject({
    replanned: 0,
  });
  expect(db.prepare("SELECT * FROM audit_entries").all()).toHaveLength(1);
  expect(db.prepare("SELECT * FROM messages").all()).toHaveLength(1);
});

it("b5. Enforce the fixed action menu and money rule", async () => {
  addOrder(order.id);
  addOrder("invalid");
  upsertRecords(db, [closure]);
  const probe: Playbook = {
    ...book,
    propose(...args) {
      const proposal = book.propose(...args);
      expect(proposal).toEqual(
        expect.objectContaining({ action: "hold_at_hub" }),
      );
      if (!proposal) throw new Error("Expected a proposal");
      expect(actionEnum.parse(proposal.action)).toBe("hold_at_hub");
      return args[0].id === "invalid"
        ? { ...proposal, action: "refund" as Proposal["action"] }
        : proposal;
    },
  };
  await runLoop(db, { playbooks: [probe] });
  const audit = db
    .prepare(
      "SELECT order_id, action_taken, guard_result FROM audit_entries ORDER BY order_id",
    )
    .all();
  expect(audit).toEqual([
    {
      order_id: "invalid",
      action_taken: "escalate",
      guard_result: JSON.stringify({
        ok: false,
        reason: "action_not_allowed",
        fallback: "escalate",
      }),
    },
    {
      order_id: order.id,
      action_taken: "hold_at_hub",
      guard_result: JSON.stringify({ ok: true }),
    },
  ]);
});
