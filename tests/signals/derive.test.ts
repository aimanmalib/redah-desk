import { expect, it } from "vitest";
import { deriveJps, highestByDistrict } from "../../src/signals/derive";
import { openDb } from "../../src/db";
import {
  activeRecordsByDistrict,
  expireRecords,
  upsertRecords,
} from "../../src/signals/store";

const at = new Date("2026-11-17T07:30:00Z");
const station = {
  station_id: "1",
  station_name: "Gauge",
  state: "SELANGOR",
  district: "Klang",
  main_basin: "",
  sub_basin: "",
  reading_at: "2026-11-17T05:30:00Z",
  level: 3,
  normal: 0,
  alert: 1,
  warning: 2,
  danger: 3,
};
it("uses inclusive thresholds, keeps the highest level, and handles missing danger", () => {
  expect(deriveJps([{ ...station, level: 1 }], "s", at)[0].level).toBe("watch");
  expect(deriveJps([{ ...station, level: 2 }], "s", at)[0].level).toBe(
    "warning",
  );
  expect(deriveJps([{ ...station, danger: null }], "s", at)[0].level).toBe(
    "warning",
  );
  const records = deriveJps([{ ...station, level: 1 }, station], "s", at);
  expect(records).toHaveLength(1);
  expect(highestByDistrict(records)[0].level).toBe("danger");
});

it("degrades confidence by age and refresh failure and expires readings", () => {
  const fresh = deriveJps([station], "s", at)[0];
  expect(fresh.confidence).toBe(0.9);
  expect(
    deriveJps([{ ...station, reading_at: "2026-11-17T02:30:00Z" }], "s", at)[0]
      .confidence,
  ).toBe(0.6);
  expect(deriveJps([station], "s", at, true)[0].confidence).toBe(0.3);
  expect(fresh.expires_at).toBe("2026-11-17T11:30:00.000Z");
  const db = openDb(":memory:");
  try {
    expect(upsertRecords(db, [fresh])).toBe(1);
    expect(upsertRecords(db, [fresh])).toBe(0);
    expect(activeRecordsByDistrict(db, at).get("Klang")).toHaveLength(1);
    const later = new Date("2026-11-17T12:00:00Z");
    expireRecords(db, later);
    expect(activeRecordsByDistrict(db, later).size).toBe(0);
  } finally {
    db.close();
  }
});
