import { afterEach, expect, test } from "vitest";
import config from "../../config/seed.json";
import population from "../../data/ref/penduduk-daerah-dosm-2026.json";
import postcodes from "../../data/ref/poskod-malaysia.json";
import registry from "../../data/ref/stesen-jps-datagovmy-2024-02.json";
import { openDb } from "../../src/db";
import { now, setNow } from "../../src/lib/clock";
import {
  matchPopulationDistricts,
  registryState,
} from "../../src/orders/geography";
import { generateOrders, seedOrders } from "../../src/orders/seed";

afterEach(() => setNow(null));

test("9: the same seed and clock generate the same book", () => {
  setNow("2026-01-01T08:00:00Z");
  expect(generateOrders(42)).toEqual(generateOrders(42));
  expect(generateOrders(43)[0].address).not.toEqual(
    generateOrders(42)[0].address,
  );
});

test("9b: reseeding replaces orders and session activity and keeps public signals", () => {
  setNow("2026-01-01T08:00:00Z");
  const db = openDb(":memory:");
  try {
    seedOrders(db, 42);
    const before = db.prepare("SELECT * FROM orders ORDER BY id").all();
    const order = db
      .prepare("SELECT id FROM orders ORDER BY id LIMIT 1")
      .pluck()
      .get();
    db.prepare(
      "INSERT INTO messages (id, order_id, direction, locale, at) VALUES ('m', ?, 'in', 'ms', 't')",
    ).run(order);
    insertDecision(db, order);
    db.prepare(
      "INSERT INTO escalations (id, order_id, created_at, reason) VALUES ('e', ?, 't', 'test')",
    ).run(order);
    db.exec(
      "INSERT INTO signals (id, source, fetched_at, raw) VALUES ('s', 'jps', 't', '')",
    );
    db.prepare("UPDATE orders SET status = 'escalated' WHERE id = ?").run(
      order,
    );
    seedOrders(db, 42);
    expect(before).toHaveLength(config.orders);
    expect(db.prepare("SELECT * FROM orders ORDER BY id").all()).toEqual(
      before,
    );
    for (const table of [
      "messages",
      "proposals",
      "audit_entries",
      "escalations",
    ]) {
      expect(db.prepare(`SELECT count(*) FROM ${table}`).pluck().get()).toBe(0);
    }
    expect(db.prepare("SELECT count(*) FROM signals").pluck().get()).toBe(1);
  } finally {
    db.close();
  }
});

function insertDecision(db: ReturnType<typeof openDb>, order: unknown) {
  db.prepare(
    `INSERT INTO proposals (id, order_id, disruption_ids, action, reason_code,
      reason_ms, reason_en, playbook_id, playbook_version, at)
      VALUES ('p', ?, '[]', 'escalate', 'test', 'test', 'test', 'flood', 1, 't')`,
  ).run(order);
  db.prepare(
    `INSERT INTO audit_entries (id, at, order_id, disruption_ids, order_before,
      playbook_id, playbook_version, proposal, guard_result, action_taken, actor, message_id)
      VALUES ('a', 't', ?, '[]', '{}', 'flood', 1, '{}', '{}', 'escalate', 'agent', 'm')`,
  ).run(order);
}

test("10 and 10b: the book reflects DOSM population and applies district aliases", () => {
  const orders = generateOrders(42);
  const total = population.rows.reduce(
    (sum, row) => sum + row.population_thousands,
    0,
  );
  for (const state of new Set(population.rows.map((row) => row.state))) {
    const statePopulation = population.rows
      .filter((row) => row.state === state)
      .reduce((sum, row) => sum + row.population_thousands, 0);
    const actual = orders.filter(
      ({ address }) => address.state === registryState(state),
    ).length;
    expect(
      Math.abs(actual / orders.length - statePopulation / total),
    ).toBeLessThanOrEqual(0.02);
  }
  for (const district of ["Larut Matang dan Selama", "Hulu Langat"]) {
    expect(orders.some(({ address }) => address.district === district)).toBe(
      true,
    );
  }
  const unmatched = matchPopulationDistricts().filter(
    ({ state, districts }) =>
      state !== "SABAH" && state !== "SARAWAK" && districts.length === 0,
  );
  expect(unmatched.map(({ district }) => district)).toEqual(["Machang"]);
});

test("11: orders pair registry districts with real city postcodes and future promises", () => {
  setNow("2026-01-01T08:00:00Z");
  const orders = generateOrders(42);
  const districts = new Set(
    registry.map(({ state, district }) => `${state}/${district}`),
  );
  const validCities = new Map(
    postcodes.state.flatMap(({ name, city }) =>
      city.map(
        (entry) =>
          [
            `${registryState(name)}/${entry.name}`,
            new Set(entry.postcode),
          ] as const,
      ),
    ),
  );
  for (const {
    address,
    promise_date,
    status,
    created_at,
    dispatched_at,
  } of orders) {
    expect(districts.has(`${address.state}/${address.district}`)).toBe(true);
    expect(
      validCities
        .get(`${address.state}/${address.city}`)
        ?.has(address.postcode),
    ).toBe(true);
    if (districts.has(`${address.state}/${address.city}`)) {
      expect(address.district).toBe(address.city);
    }
    expect(Date.parse(promise_date)).toBeGreaterThan(now().getTime());
    expect(Date.parse(created_at)).toBeLessThanOrEqual(now().getTime());
    if (status === "in_transit") {
      expect(dispatched_at).not.toBeNull();
      expect(dispatched_at! >= created_at).toBe(true);
    } else {
      expect(dispatched_at).toBeNull();
    }
  }
  expect(orders.filter((order) => order.buyer_lang === "ms")).toHaveLength(
    Math.round(config.orders * config.ms_share),
  );
  expect(orders.filter((order) => order.status === "in_transit")).toHaveLength(
    Math.round(config.orders * config.in_transit_share),
  );
});
