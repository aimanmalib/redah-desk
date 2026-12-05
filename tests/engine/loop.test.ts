import { afterEach, beforeEach, expect, test } from "vitest";
import { openDb } from "../../src/db";
import { renderStoredTemplate } from "../../src/chat/templates";
import { setNow } from "../../src/lib/clock";
import type { DisruptionRecord, Order, Playbook } from "../../src/lib/types";
import {
  decideOrder,
  latestProposals,
  openEscalations,
  runLoop,
} from "../../src/engine/loop";
import * as flood from "../../src/playbooks/flood";
import * as storm from "../../src/playbooks/storm";
import { at, order, proposal, record } from "./fixtures";
import promise from "../../config/promise.json";
import thresholds from "../../config/thresholds.json";
import { addDays, hourMs } from "../../src/engine/calendar";

let db: ReturnType<typeof openDb>;
let records: DisruptionRecord[];
function insertOrder(entry: Order) {
  db.prepare(
    `INSERT INTO orders (
    id, seller_id, buyer_id, buyer_name, buyer_lang, buyer_phone_masked, address,
    hub_id, items_summary, value_rm, cod, status, promise_date, dispatched_at, created_at
  ) VALUES (
    @id, @seller_id, @buyer_id, @buyer_name, @buyer_lang, @buyer_phone_masked, @address,
    @hub_id, @items_summary, @value_rm, @cod, @status, @promise_date, @dispatched_at, @created_at
  )`,
  ).run({
    ...entry,
    address: JSON.stringify(entry.address),
    cod: Number(entry.cod),
  });
}

function orderById(database: typeof db, id: string): Order | undefined {
  const row = database.prepare("SELECT * FROM orders WHERE id = ?").get(id) as
    | (Omit<Order, "address" | "cod"> & { address: string; cod: number })
    | undefined;
  return (
    row && { ...row, address: JSON.parse(row.address), cod: Boolean(row.cod) }
  );
}

const options = () => ({
  playbooks: [flood, storm],
  queries: {
    affectedOrders: (database: typeof db, districts: string[]) =>
      (
        database.prepare("SELECT id FROM orders ORDER BY rowid").all() as {
          id: string;
        }[]
      )
        .map(({ id }) => orderById(database, id)!)
        .filter((entry) => districts.includes(entry.address.district)),
    orderById,
    updateOrder: (database: typeof db, id: string, changes: Partial<Order>) =>
      database
        .prepare(
          `UPDATE orders SET status = ?, promise_date = COALESCE(?, promise_date)
        WHERE id = ?`,
        )
        .run(changes.status, changes.promise_date ?? null, id),
    activeRecordsByDistrict: () =>
      new Map(records.length ? [[order.address.district, records]] : []),
  },
});
const count = (table: "messages" | "audit_entries") =>
  (
    db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as {
      count: number;
    }
  ).count;

function reply(time = at, intent = "relocated") {
  db.prepare(
    `INSERT INTO messages (id, order_id, direction, locale, at, intent, place, district, evacuation_centre)
    VALUES (?, ?, 'in', 'ms', ?, ?, 'PPS Klang', 'Klang', 1)`,
  ).run(`reply-${time}`, order.id, time, intent);
}

beforeEach(() => {
  setNow(at);
  db = openDb(":memory:");
  insertOrder(order);
  records = [record];
});
afterEach(() => {
  db.close();
  setNow(null);
});

test("holds several orders, records each question and audit, and is idempotent", async () => {
  insertOrder({ ...order, id: "second" });
  records.push({
    ...record,
    id: "storm",
    type: "storm",
    level: "watch",
    confidence: 0.2,
  });
  const sent: string[] = [];
  const dependencies = {
    ...options(),
    messenger: (_db: typeof db, message: { order_id: string }) => {
      sent.push(message.order_id);
    },
  };
  expect(await runLoop(db, dependencies)).toEqual({
    replanned: 2,
    promiseMoved: 2,
    escalated: 0,
  });
  expect(orderById(db, order.id)).toMatchObject({
    status: "held",
    promise_date: "2026-11-18",
  });
  expect(sent).toEqual([order.id, "second"]);
  expect(count("audit_entries")).toBe(2);
  expect(latestProposals(db)).toContainEqual(
    expect.objectContaining({
      order_id: order.id,
      action: "hold_at_hub",
      level: "danger",
      rowid: expect.any(Number),
    }),
  );
  expect((await runLoop(db, dependencies)).replanned).toBe(0);
  expect(count("audit_entries")).toBe(2);
});

test("uses stronger evidence when flood and storm tie at watch", async () => {
  const floodWatch = {
    ...record,
    level: "watch" as const,
    confidence: thresholds.jps_old_confidence,
  };
  records = [
    floodWatch,
    {
      ...floodWatch,
      id: "storm",
      type: "storm",
      confidence: thresholds.met_confidence,
    },
  ];

  expect((await runLoop(db, options())).escalated).toBe(0);
  expect(orderById(db, order.id)?.status).toBe(order.status);
  expect(count("messages")).toBe(0);
  expect(latestProposals(db)[0]).toMatchObject({
    action: "deliver_as_normal",
    proposal: {
      playbook_id: "storm",
      disruption_ids: ["storm", floodWatch.id],
    },
  });
});

test("a new warning reply redirects once, with confirmation left to chat", async () => {
  records = [{ ...record, level: "warning" }];
  await runLoop(db, options());
  expect(orderById(db, order.id)?.status).toBe("awaiting_buyer");
  expect(count("messages")).toBe(1);
  reply();
  await decideOrder(db, order.id, options());
  await decideOrder(db, order.id, options());
  expect(orderById(db, order.id)?.status).toBe("redirected");
  expect(count("audit_entries")).toBe(2);
  expect(count("messages")).toBe(2);
});

test("stores questions that render the full flood message in both buyer locales", async () => {
  insertOrder({ ...order, id: "second", buyer_lang: "en" });
  records = [{ ...record, level: "warning" }];
  await runLoop(db, options());

  const messages = db
    .prepare<
      [],
      {
        template_id: string;
        locale: Order["buyer_lang"];
        template_vars: string;
      }
    >("SELECT template_id, locale, template_vars FROM messages ORDER BY rowid")
    .all();
  expect(
    messages.map(({ template_id, locale, template_vars }) =>
      renderStoredTemplate(template_id, locale, JSON.parse(template_vars)),
    ),
  ).toEqual([
    'Hai Mira, pesanan order (Books) dijadualkan ke Klang. Kawasan itu sedang mengalami banjir. Adakah anda masih di alamat 1 Jalan Baru? Balas "ya" atau beritahu lokasi anda sekarang. (Mesej automatik; lokasi anda hanya digunakan untuk pesanan ini.)',
    'Hi Mira, order second (Books) is on its way to Klang. That area is affected by flood. Are you still at 1 Jalan Baru? Reply "yes" or tell us where you are now. (Automated message; your location is used only for this order.)',
  ]);
  expect(latestProposals(db)[0]?.proposal).toMatchObject({
    reason_code: "flood_awaiting_buyer",
    reason_ms: "Menunggu pengesahan lokasi daripada pembeli",
    reason_en: "Waiting for the buyer to confirm their location",
  });
});

test.each(["warning", "watch", null] as const)(
  "a stored relocation waits for danger to drop to %s",
  async (level) => {
    await runLoop(db, options());
    reply();
    await decideOrder(db, order.id, options());
    expect(orderById(db, order.id)?.status).toBe("held");
    records = level ? [{ ...record, level }] : [];
    expect((await runLoop(db, options())).replanned).toBe(1);
    expect(orderById(db, order.id)?.status).toBe("redirected");
    expect(
      db
        .prepare(
          "SELECT template_id, locale, at FROM messages WHERE template_id = 'confirm_redirect'",
        )
        .all(),
    ).toEqual([
      {
        template_id: "confirm_redirect",
        locale: order.buyer_lang,
        at: new Date(at).toISOString(),
      },
    ]);
    expect((await runLoop(db, options())).replanned).toBe(0);
  },
);

test("restores the pre-hold status and keeps the open question when danger first becomes warning", async () => {
  await runLoop(db, options());
  records = [{ ...record, level: "warning" }];
  await runLoop(db, options());
  expect(orderById(db, order.id)?.status).toBe("awaiting_buyer");
  expect(count("messages")).toBe(1);
  records = [];
  await runLoop(db, options());
  expect(orderById(db, order.id)?.status).toBe("in_transit");
});

test("an overlong hold escalates through the guard and is terminal", async () => {
  records = [{ ...record, expires_at: "2026-12-01T07:00:00Z" }];
  expect((await runLoop(db, options())).escalated).toBe(1);
  expect(openEscalations(db)).toContainEqual(
    expect.objectContaining({ order_id: order.id, reason: "promise_limit" }),
  );
  expect(count("messages")).toBe(0);
  records = [record];
  expect((await runLoop(db, options())).replanned).toBe(0);
  expect(count("audit_entries")).toBe(1);
});

test("an unchanged warning settles the hold when the question times out", async () => {
  records = [
    { ...record, level: "warning", expires_at: "2026-11-19T07:00:00Z" },
  ];
  const dependencies = options();
  await runLoop(db, dependencies);
  const deadline = new Date(
    Date.parse(at) + promise.buyer_reply_hours * 3_600_000,
  );
  setNow(deadline);
  expect((await runLoop(db, dependencies)).replanned).toBe(1);
  expect(orderById(db, order.id)?.status).toBe("held");
  expect((await runLoop(db, dependencies)).replanned).toBe(0);
  expect(count("messages")).toBe(1);
});

test.each([0, 1])(
  "polling ignores a relocation received %i ms after the question deadline",
  async (offset) => {
    records = [
      { ...record, level: "warning", expires_at: "2026-11-19T07:00:00Z" },
    ];
    const dependencies = options();
    await runLoop(db, dependencies);
    const deadline = Date.parse(at) + promise.buyer_reply_hours * hourMs;
    setNow(new Date(deadline));
    await runLoop(db, dependencies);
    expect(orderById(db, order.id)?.status).toBe("held");

    const late = new Date(deadline + offset);
    setNow(late);
    reply(late.toISOString());
    expect((await runLoop(db, dependencies)).replanned).toBe(0);
    expect(orderById(db, order.id)?.status).toBe("held");
    expect(count("audit_entries")).toBe(2);
    expect(count("messages")).toBe(2);
  },
);

test("polling can use a timely danger reply after the deadline despite a late follow-up", async () => {
  await runLoop(db, options());
  const deadline = Date.parse(at) + promise.buyer_reply_hours * hourMs;
  reply(new Date(deadline - 1).toISOString());
  setNow(new Date(deadline));
  reply(new Date(deadline).toISOString(), "still_here");
  records = [
    { ...record, level: "warning", expires_at: "2026-11-19T07:00:00Z" },
  ];

  expect((await runLoop(db, options())).replanned).toBe(1);
  expect(orderById(db, order.id)?.status).toBe("redirected");
});

test("a renewed record cannot extend a hold beyond the original promise cap", async () => {
  await runLoop(db, options());
  records = [
    {
      ...record,
      expires_at: `${addDays(order.promise_date, promise.max_hold_days)}T08:00:00Z`,
    },
  ];
  expect((await runLoop(db, options())).escalated).toBe(1);
  expect(openEscalations(db)[0]?.reason).toBe("promise_limit");
});

test("invalid proposals from a replacement playbook still go through the guard", async () => {
  const compiled: Playbook = {
    meta: { ...flood.meta, id: "compiled" },
    propose: () => ({ ...proposal, action: "deliver_as_normal" }),
  };
  const dependencies = { ...options(), playbooks: [compiled] };
  expect((await runLoop(db, dependencies)).escalated).toBe(1);
  expect(latestProposals(db)[0]).toMatchObject({
    action: "escalate",
    proposal: { action: "deliver_as_normal", playbook_id: "compiled" },
  });
  expect(openEscalations(db)[0]?.reason).toBe("destination_danger");
});

test("a null proposal from the highest level lets a lower playbook decide", async () => {
  records = [
    { ...record, level: "warning" },
    { ...record, id: "storm", type: "storm", level: "watch" },
  ];
  const dependencies = {
    ...options(),
    playbooks: [storm, { ...flood, propose: () => null }],
  };
  await runLoop(db, dependencies);
  expect(latestProposals(db)[0]).toMatchObject({
    action: "deliver_as_normal",
    level: "warning",
    proposal: { playbook_id: "storm" },
  });
});

test("a failed messenger rolls back writes from the decision", async () => {
  const dependencies = {
    ...options(),
    messenger: (database: typeof db) => {
      dbWrite(database);
      throw new Error("message write failed");
    },
  };
  function dbWrite(database: typeof db) {
    database
      .prepare(
        "INSERT INTO messages (id, order_id, direction, locale, at) VALUES ('out', ?, 'out', 'ms', ?)",
      )
      .run(order.id, at);
  }
  await expect(runLoop(db, dependencies)).rejects.toThrow(
    "message write failed",
  );
  expect(count("messages")).toBe(0);
  expect(count("audit_entries")).toBe(0);
  expect(orderById(db, order.id)?.status).toBe(order.status);
});
