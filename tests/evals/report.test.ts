import { expect, it } from "vitest";
import { parseReport, reportRows } from "../../src/evals/report";

it("uses today's config, counts unanswered calls, and hides unrun warning timings", () => {
  const timing = { median_ms: 2220, slowest_ms: 3000 };
  const model = {
    model: "old",
    replies: { cases: 21, answered: 19, intent: 18, ...timing },
    notices: { cases: 2, answered: 1, exact: 1, ...timing },
    warnings: { cases: 0, answered: 0, records: 0, accepted: 0, ...timing },
    misses: [],
  };
  const report = parseReport(
    JSON.stringify({
      sets: { replies: 21, notices: 2, warnings: 0 },
      models: [model, { ...model, model: "current" }],
      configured: { normalise: "old", classify: "old" },
      extra: true,
    }),
  );
  expect(report).not.toBeNull();
  const rows = reportRows(report!, {
    normalise: "current",
    classify: "current",
  });
  expect(rows.map(({ in_use }) => in_use)).toEqual([false, true]);
  expect(rows[0]).toMatchObject({
    warnings_run: false,
    unanswered: 3,
    calls: 23,
    replies: { median: "2.2", slowest: "3.0" },
  });
});

it("returns null for invalid JSON or a missing models list", () => {
  expect(parseReport("broken")).toBeNull();
  expect(parseReport("{}")).toBeNull();
});
