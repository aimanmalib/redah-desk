import { expect, it } from "vitest";
import settings from "../../config/evals.json";
import { noticeCases, replyCases } from "../../src/evals/cases";
import { runModel } from "../../src/evals/run";
import { getModel, type Model } from "../../src/lib/model";

const fixtures = () => ({
  replies: replyCases(),
  notices: noticeCases(),
  warnings: [],
});
const warning = {
  id: "warning",
  text: "Thunderstorms, heavy rain and strong winds are expected over the state of Johor (Mersing) until 12:00 PM; Tuesday, 10 November 2026.",
  pasted_at: "2026-11-10T10:00:00+08:00",
};

it("matches the recorded answers", async () => {
  const result = await runModel(
    "recorded answers",
    getModel(),
    fixtures(),
    settings,
  );
  expect(result.replies).toMatchObject({
    answered: 21,
    intent: 21,
    relocated: 7,
    relief_centre: 7,
    district: 7,
  });
  expect(result.notices).toMatchObject({ answered: 2, exact: 2 });
  expect(result.misses).toEqual([]);
});

it("scores relocation details only when the model identifies relocation", async () => {
  const model: Model = {
    ...getModel(),
    async classify(schema) {
      return schema.parse({
        intent: "still_here",
        place: null,
        evacuation_centre: false,
        district: null,
      });
    },
  };
  const result = await runModel("still here", model, fixtures(), settings);
  expect(result.replies).toMatchObject({
    intent: 3,
    relief_centre: 0,
    district: 0,
  });
  expect(result.misses).toHaveLength(18);
});

it("counts the desk's warning checks record by record", async () => {
  const base = {
    type: "storm",
    state: "Johor",
    district: "Mersing",
    level: "warning",
    expires_at: "2026-11-10T12:00:00+08:00",
    quote: "heavy rain and strong winds",
    confidence: 0.9,
  };
  const model: Model = {
    ...getModel(),
    async complete(schema) {
      return schema.parse({
        records: [
          base,
          { ...base, district: "Atlantis" },
          { ...base, quote: "a river burst its banks" },
          { ...base, confidence: 0.2 },
          { ...base, district: null },
        ],
      });
    },
  };
  const result = await runModel(
    "warnings",
    model,
    { replies: [], notices: [], warnings: [warning] },
    settings,
  );
  expect(result.warnings).toMatchObject({
    answered: 1,
    records: 5,
    accepted: 1,
    unknown_district: 1,
    quote_absent: 1,
    low_confidence: 1,
    no_district: 1,
  });
});

it("keeps running after failures without crediting unclear replies", async () => {
  async function fail(): Promise<never> {
    throw new Error("offline");
  }
  const result = await runModel(
    "unavailable",
    { complete: fail, classify: fail },
    { ...fixtures(), warnings: [warning] },
    settings,
  );
  for (const set of [result.replies, result.notices, result.warnings]) {
    expect(set).toMatchObject({ answered: 0, median_ms: 0, slowest_ms: 0 });
  }
  expect(result.replies.intent).toBe(0);
  expect(result.notices.exact).toBe(0);
  expect(result.misses).toHaveLength(23);
  expect(result.misses.every(({ got }) => got === "no answer")).toBe(true);
});
