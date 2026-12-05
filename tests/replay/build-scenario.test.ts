import { expect, it } from "vitest";
import thresholds from "../../config/thresholds.json";
import { openDb } from "../../src/db";
import { decideOrders } from "../../src/engine/loop";
import { setNow } from "../../src/lib/clock";
import type { DisruptionRecord } from "../../src/lib/types";
import { seedOrders } from "../../src/orders/seed";
import { buildHours } from "../../src/replay/hours";
import { highestByDistrict } from "../../src/signals/derive";
import { pollSignals } from "../../src/signals/poll";
import { activeRecordsByDistrict } from "../../src/signals/store";
import { buildScenario } from "../../src/replay/build-scenario";
import { scenarioSchema } from "../../src/orders/scenario";

it("derives three recorded hours, including danger, with recorded relief centres and warnings", async () => {
  const scenario = await buildScenario([
    "2026-11-17T0614",
    "2026-11-17T0714",
    "2026-11-17T0814",
  ]);
  expect(scenarioSchema.parse(scenario).timeline).toHaveLength(3);
  const records = scenario.timeline[1].records;
  expect(records).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ level: "danger", district: "Kerian" }),
      expect.objectContaining({ level: "danger", district: "Klang" }),
      expect.objectContaining({
        evidence: expect.objectContaining({ source: "jkm" }),
      }),
      expect.objectContaining({
        evidence: expect.objectContaining({ source: "met" }),
      }),
    ]),
  );
});

it("agrees with the recorded desk's danger and warning districts and seeded decisions", async () => {
  const scenario = await buildScenario(["2026-11-17T0714"]);
  const [hour] = scenario.timeline;
  const previous = process.env.REDAH_OFFLINE;
  const db = openDb(":memory:");
  try {
    process.env.REDAH_OFFLINE = "1";
    setNow(hour.at);
    seedOrders(db, scenario.seed);
    await pollSignals(db);
    const live = highestByDistrict(
      [...activeRecordsByDistrict(db, hour.at).values()].flat(),
    );
    const decisions = await decideOrders(db, null);
    const [entry] = await buildHours(scenario, hour.at);
    const serious = (
      records: Pick<DisruptionRecord, "state" | "district" | "level">[],
    ) =>
      records
        .filter(({ level }) => level !== "watch")
        .map(({ state, district, level }) =>
          JSON.stringify([state, district, level]),
        )
        .sort();
    expect(serious(entry.districts)).toEqual(serious(live));
    expect(entry.totals.needs_action).toBe(
      decisions.filter(({ action }) => action !== "deliver_as_normal").length,
    );
  } finally {
    setNow(null);
    db.close();
    if (previous === undefined) delete process.env.REDAH_OFFLINE;
    else process.env.REDAH_OFFLINE = previous;
  }
});

it("carries forward a missing state page until the next recorded snapshot", async () => {
  const scenario = await buildScenario([
    "2026-11-16T1914",
    "2026-11-16T2014",
    "2026-11-16T2114",
  ]);
  const readings = scenario.timeline.map(({ records }) =>
    records.find(
      ({ district, evidence }) =>
        district === "Hulu Selangor" && evidence?.source === "jps",
    ),
  );
  expect(readings[0]?.level).toBe("watch");
  expect(readings[1]).toMatchObject({
    id: readings[0]?.id,
    confidence: thresholds.jps_stale_confidence,
    expires_at: readings[0]?.expires_at,
  });
  expect(readings[2]).toBeUndefined();
});
