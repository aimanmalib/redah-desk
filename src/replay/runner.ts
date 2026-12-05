import config from "../../config/sim.json";
import { openDb, type Db } from "../db";
import { dayMs, localDate } from "../engine/calendar";
import { decideOrders } from "../engine/loop";
import { setNow } from "../lib/clock";
import type { Order, ReplayPolicy } from "../lib/types";
import { seedOrders } from "../orders/seed";
import { loadEnabledPlaybooks } from "../playbooks/registry";
import { highestByDistrict } from "../signals/derive";
import { attemptFails, seededDraw, type Courier } from "./courier";
import { replaceRecords } from "./database";
import {
  compareSummaries,
  policies,
  signalCoverage,
  summarizePolicy,
  touchedOrders,
  type Attempts,
} from "./metrics";
import { recordedClassifier, replyToQuestions } from "./replies";
import {
  districtKey,
  simulationHours,
  type District,
  type Scenario,
} from "./scenario";

interface Options {
  seed: typeof seedOrders;
  courier: Courier;
  labels: District[] | null;
}

function simulateAttempts(
  db: Db,
  book: Order[],
  policy: ReplayPolicy,
  hour: Scenario["timeline"][number],
  { courier, seed }: { courier: Courier; seed: number },
  tally: Attempts,
) {
  const districts = new Map(
    highestByDistrict(hour.records).flatMap(({ state, district, level }) =>
      state && district
        ? [[districtKey({ state, district }), level] as const]
        : [],
    ),
  );
  const heldStates = new Set(
    hour.records.map(({ state }) => state?.toUpperCase()),
  );
  const status = db
    .prepare<[string], Order["status"]>(
      "SELECT status FROM orders WHERE id = ?",
    )
    .pluck();
  const delivered = db.prepare(
    "UPDATE orders SET status = 'delivered' WHERE id = ?",
  );
  const date = localDate(Date.parse(hour.at));
  tally.heldAtEnd = 0;
  db.transaction(() => {
    for (const order of book) {
      const state = status.get(order.id);
      if (
        state === "delivered" ||
        state === "failed" ||
        state === "escalated"
      )
        continue;
      if (
        state === "held" ||
        state === "awaiting_buyer" ||
        (policy === "hold_all" &&
          heldStates.has(order.address.state.toUpperCase()))
      ) {
        tally.heldAtEnd++;
        continue;
      }
      const level = districts.get(districtKey(order.address));
      const draw = seededDraw(seed, order.id, hour.at, "attempt");
      if (attemptFails(courier, level, state === "redirected", draw)) {
        tally.failed++;
        continue;
      }
      delivered.run(order.id);
      tally.delivered++;
      if (date > order.promise_date) {
        tally.late++;
        tally.daysLate +=
          (Date.parse(date) - Date.parse(order.promise_date)) / dayMs;
      }
    }
  })();
}

async function simulatePolicy(
  scenario: Scenario,
  policy: ReplayPolicy,
  options: Options,
  hours: Scenario["timeline"],
  playbooks: Awaited<ReturnType<typeof loadEnabledPlaybooks>>,
) {
  const db = openDb(":memory:");
  try {
    setNow(hours[0].at);
    const book = options.seed(db, scenario.seed);
    const orders = new Map(book.map((order) => [order.id, order]));
    const records = hours.flatMap((hour) => hour.records);
    const classifier = recordedClassifier();
    const attempts = { failed: 0, delivered: 0, heldAtEnd: 0, late: 0, daysLate: 0 };
    for (const hour of hours) {
      setNow(hour.at);
      if (policy === "agent") {
        replaceRecords(db, hour.records);
        const decisions = await decideOrders(db, null, { playbooks });
        await replyToQuestions(
          db,
          decisions,
          orders,
          {
            at: hour.at,
            seed: scenario.seed,
            courier: options.courier,
            classifier,
          },
          { playbooks },
        );
      }
      simulateAttempts(
        db,
        book,
        policy,
        hour,
        { courier: options.courier, seed: scenario.seed },
        attempts,
      );
    }
    return summarizePolicy(
      db,
      policy,
      book,
      touchedOrders(book, records),
      attempts,
      signalCoverage(options.labels, records),
    );
  } finally {
    db.close();
  }
}

export async function runScenario(
  scenario: Scenario,
  overrides: Partial<Options> = {},
) {
  return compareSummaries(await runPolicies(scenario, policies, overrides));
}

export async function runPolicies(
  scenario: Scenario,
  selected: readonly ReplayPolicy[],
  overrides: Partial<Options> = {},
) {
  const options = {
    seed: seedOrders,
    courier: config,
    labels: null,
    ...overrides,
  };
  const hours = [...simulationHours(scenario)];
  const playbooks = await loadEnabledPlaybooks();
  const results = [];
  try {
    for (const policy of selected) {
      results.push(
        await simulatePolicy(scenario, policy, options, hours, playbooks),
      );
    }
    return results;
  } finally {
    setNow(null);
  }
}
