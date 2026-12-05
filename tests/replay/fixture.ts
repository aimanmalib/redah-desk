import type { Db } from "../../src/db";
import type { DisruptionRecord } from "../../src/lib/types";
import { seedOrders } from "../../src/orders/seed";

export const first = "2026-11-17T07:14:00.000Z";
export const second = "2026-11-17T08:14:00.000Z";
export const flood: DisruptionRecord = {
  id: "flood",
  type: "flood",
  state: "KELANTAN",
  district: "Pasir Mas",
  level: "danger",
  confidence: 0.9,
  starts_at: first,
  expires_at: second,
  source_refs: [],
  summary_ms: "Banjir",
  summary_en: "Flood",
  created_by: "jps-rule",
  evidence: {
    source: "jps",
    reading_at: first,
    station: "Sungai Kelantan",
    value: 12,
    threshold: 10,
  },
};

export const scenario = {
  seed: 42,
  timeline: [
    { at: first, records: [flood] },
    { at: second, records: [] },
  ],
};

export function seedTwo(db: Db, seed = scenario.seed) {
  const orders = seedOrders(db, seed).slice(0, 2);
  db.prepare("DELETE FROM orders WHERE id NOT IN (?, ?)").run(
    orders[0].id,
    orders[1].id,
  );
  const [affected, unaffected] = orders.map((order, index) => ({
    ...order,
    status: "open" as const,
    address: {
      ...order.address,
      state: flood.state!,
      district: index ? "Kota Bharu" : flood.district!,
    },
    promise_date: index ? "2026-11-17" : "2026-11-10",
  }));
  const update = db.prepare(
    "UPDATE orders SET status = ?, address = ?, promise_date = ? WHERE id = ?",
  );
  for (const order of [affected, unaffected]) {
    update.run(
      order.status,
      JSON.stringify(order.address),
      order.promise_date,
      order.id,
    );
  }
  return [affected, unaffected];
}
