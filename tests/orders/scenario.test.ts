import { expect, test } from "vitest";
import scenario from "../../data/scenarios/synthetic-flood.json";
import { scenarioSchema } from "../../src/orders/scenario";

test("the synthetic fallback is a valid 48-hour rising and receding flood", () => {
  const { timeline, seed } = scenarioSchema.parse(scenario);
  expect(Number.isInteger(seed)).toBe(true);
  expect(Date.parse(timeline.at(-1)!.at) - Date.parse(timeline[0].at)).toBe(
    48 * 3_600_000,
  );
  expect(timeline[0].records.every(({ level }) => level === "watch")).toBe(
    true,
  );
  expect(timeline.at(-1)?.records).toEqual([]);
  for (const state of ["KELANTAN", "TERENGGANU"]) {
    expect(
      timeline.some(({ records }) =>
        records.some(
          (record) => record.state === state && record.level === "danger",
        ),
      ),
    ).toBe(true);
  }
  expect(
    scenarioSchema.safeParse({ ...scenario, timeline: [...timeline].reverse() })
      .success,
  ).toBe(false);
});
