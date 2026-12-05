import seed from "../../config/seed.json";
import type { Db } from "../db";
import { runLoop } from "../engine/loop";
import { highestLevel } from "../engine/records";
import { mode, now } from "../lib/clock";
import { seedOrders } from "../orders/seed";
import { pollSignals } from "../signals/poll";
import { activeRecordsByDistrict } from "../signals/store";

const danger = ["Kerian", "Klang"];
const relief = [
  "Larut Matang dan Selama",
  "Kuala Selangor",
  "Manjung",
  "Hilir Perak",
  "Kampar",
];

export async function resetDemoData(db: Db) {
  if (mode() !== "recorded") throw new Error("Reset requires recorded mode");
  db.transaction(() => {
    seedOrders(db);
    db.exec(`
      DELETE FROM disruption_records;
      DELETE FROM signals;
      DELETE FROM compile_events;
      DELETE FROM compile_runs;
    `);
  })();
  await pollSignals(db);
  await runLoop(db);
}

function checkDistricts(db: Db) {
  const districts = [...activeRecordsByDistrict(db, now())];
  const atDanger = districts
    .filter(([, records]) => highestLevel(records) === "danger")
    .map(([district]) => district);
  const atWarning = districts.filter(
    ([, records]) =>
      highestLevel(records) === "warning" &&
      records.some(
        ({ level, type }) => level === "warning" && type === "flood",
      ),
  );
  const atReliefWarning = atWarning
    .filter(([, records]) =>
      records.some(
        ({ level, type, created_by }) =>
          level === "warning" && type === "flood" && created_by === "jkm-rule",
      ),
    )
    .map(([district]) => district);
  for (const [actual, expected, label] of [
    [atDanger, danger, "danger"],
    [atReliefWarning, relief, "relief-centre warning"],
  ] as const) {
    if (
      actual.length !== expected.length ||
      expected.some((name) => !actual.includes(name))
    )
      throw new Error(
        `Expected ${label} districts ${expected.join(", ")}; found ${actual.join(", ")}`,
      );
  }
  return atWarning.map(([district]) => district);
}

function count(db: Db, query: string) {
  return db.prepare(query).pluck().get() as number;
}

function requireLane(db: Db, districts: string[], status: string) {
  const orders = db
    .prepare(
      `
    SELECT status FROM orders WHERE json_extract(address, '$.district') = ?
  `,
    )
    .pluck();
  let total = 0;
  for (const district of districts) {
    const states = orders.all(district);
    if (!states.length || states.some((value) => value !== status))
      throw new Error(
        `Expected affected orders in ${district} all in lane ${status}`,
      );
    total += states.length;
  }
  const actual = db
    .prepare("SELECT count(*) FROM orders WHERE status = ?")
    .pluck()
    .get(status);
  if (actual !== total)
    throw new Error(
      `Expected ${total} orders in lane ${status}; found ${actual}`,
    );
  return total;
}

export function checkDemoState(db: Db) {
  const warning = checkDistricts(db);
  if (count(db, "SELECT count(*) FROM orders") !== seed.orders)
    throw new Error(`Expected ${seed.orders} seeded orders`);
  const asked = requireLane(db, warning, "awaiting_buyer");
  const held = requireLane(db, danger, "held");
  const redirected = count(
    db,
    "SELECT count(*) FROM orders WHERE status = 'redirected'",
  );
  const escalated = count(
    db,
    "SELECT count(*) FROM orders WHERE status = 'escalated'",
  );
  const leftovers = {
    redirected,
    escalated,
    replies: count(db, "SELECT count(*) FROM messages WHERE direction = 'in'"),
    escalations: count(db, "SELECT count(*) FROM escalations"),
    bulletins: count(
      db,
      "SELECT count(*) FROM signals WHERE source = 'bulletin'",
    ),
    compileRuns: count(db, "SELECT count(*) FROM compile_runs"),
    compileEvents: count(db, "SELECT count(*) FROM compile_events"),
  };
  const remaining = Object.entries(leftovers).filter(([, value]) => value);
  if (remaining.length)
    throw new Error(
      `Session data remains: ${remaining.map(([name, value]) => `${name}=${value}`).join(", ")}`,
    );
  const watch = count(
    db,
    "SELECT count(DISTINCT order_id) FROM proposals WHERE level = 'watch'",
  );
  return {
    dangerDistricts: danger.length,
    needsActionDistricts: danger.length + warning.length,
    needsAction: asked + held,
    asked,
    held,
    redirected,
    escalated,
    watch,
  };
}
