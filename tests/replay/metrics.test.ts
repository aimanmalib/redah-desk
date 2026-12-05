import { expect, it } from "vitest";
import { signalCoverage } from "../../src/replay/metrics";
import { flood } from "./fixture";

it("counts distinct labelled districts independently by source and state", () => {
  const labels = [
    { state: "Kelantan", district: "Pasir Mas" },
    { state: "Perak", district: "Kerian" },
  ];
  expect(
    signalCoverage(labels, [
      flood,
      flood,
      { ...flood, evidence: { source: "jkm", reading_at: flood.starts_at } },
      {
        ...flood,
        state: "Pahang",
        evidence: { source: "met", reading_at: flood.starts_at },
      },
    ]),
  ).toEqual({ labelled: 2, gauges: 1, relief_centres: 1, warnings: 0 });
  expect(signalCoverage(null, [flood])).toBeNull();
});
