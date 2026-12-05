import { describe, expect, it } from "vitest";
import { buildSheet } from "../../src/exercise/sheet";
import type { HourEntry } from "../../src/lib/types";

type District = HourEntry["districts"][number];

const times = ["03", "04", "05", "06", "07", "08"].map(
  (hour) => `2026-11-17T${hour}:14:00Z`,
);
const gauge: District = {
  district: "Klang",
  state: "Selangor",
  level: "warning",
  needs_action: 4,
  evidence: { source: "jps", reading_at: times[0], value: 3, threshold: 3 },
};
const centre: District = {
  district: "Manjung",
  state: "Perak",
  level: "warning",
  needs_action: 6,
  evidence: { source: "jkm", reading_at: times[3], centres: 2, evacuees: 75 },
};
const warning: District = {
  ...centre,
  district: "Sibu",
  state: "Sarawak",
  evidence: { source: "met", reading_at: times[3] },
};
const watch: District = {
  ...gauge,
  district: "Gombak",
  level: "watch",
  needs_action: 0,
};
const danger: District = {
  ...gauge,
  level: "danger",
  evidence: { source: "jps", reading_at: times[4], value: 4, threshold: 4 },
};

function hour(
  index: number,
  districts: District[],
  needs_action: number,
  [awaiting_buyer, held, redirected, escalated]: [
    number,
    number,
    number,
    number,
  ],
): HourEntry {
  return {
    at: times[index],
    districts,
    totals: {
      needs_action,
      watch: 0,
      awaiting_buyer,
      held,
      redirected,
      escalated,
    },
    orders: [],
    sources: [],
  };
}

describe("tabletop exercise sheet", () => {
  it("retains the first hour, groups quiet hours and shows district changes and desk counts", () => {
    const sheet = buildSheet([
      hour(0, [gauge], 4, [3, 1, 0, 0]),
      hour(1, [gauge, watch], 4, [3, 1, 0, 0]),
      hour(2, [gauge], 4, [3, 1, 0, 0]),
      hour(3, [gauge, centre, warning], 16, [8, 4, 3, 1]),
      hour(4, [danger, warning], 10, [0, 4, 5, 1]),
      hour(5, [danger, warning, watch], 9, [0, 4, 4, 1]),
    ]);

    expect(sheet.steps).toEqual([
      {
        at: times[0],
        inject: [{ ...gauge, cleared: false }],
        response: { asked: 3, held: 1, redirected: 0, escalated: 0 },
        total: 4,
        delta: null,
        quiet: null,
      },
      {
        at: times[3],
        inject: [
          { ...centre, cleared: false },
          { ...warning, cleared: false },
        ],
        response: { asked: 8, held: 4, redirected: 3, escalated: 1 },
        total: 16,
        delta: 12,
        quiet: { from: times[1], to: times[2] },
      },
      {
        at: times[4],
        inject: [
          { ...danger, cleared: false },
          { ...centre, cleared: true },
        ],
        response: { asked: 0, held: 4, redirected: 5, escalated: 1 },
        total: 10,
        delta: -6,
        quiet: null,
      },
    ]);
    expect(sheet.summary).toEqual({
      districts: 2,
      parcels: 9,
      gauges: 1,
      centres: 0,
      warnings: 1,
    });
  });

  it("counts bulletin districts in the summary without attributing them to an official source", () => {
    const bulletin: District = {
      ...warning,
      district: "Gerik",
      evidence: { source: "bulletin", reading_at: times[0] },
    };
    expect(
      buildSheet([
        hour(0, [gauge, centre, warning, bulletin], 22, [12, 10, 0, 0]),
      ]).summary,
    ).toEqual({
      districts: 4,
      parcels: 22,
      gauges: 1,
      centres: 1,
      warnings: 1,
    });
  });

  it("handles an empty replay", () => {
    expect(buildSheet([])).toEqual({
      steps: [],
      summary: { districts: 0, parcels: 0, gauges: 0, centres: 0, warnings: 0 },
    });
  });
});
