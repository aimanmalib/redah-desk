import { expect, it } from "vitest";
import { buildHours } from "../../src/replay/hours";
import { first, flood, scenario, second, seedTwo } from "./fixture";

it("omits opening quiet hours and keeps a fresh book for each actionable hour", async () => {
  const quiet = "2026-11-17T06:14:00.000Z";
  const records = [{ ...flood, expires_at: "2026-11-17T09:14:00.000Z" }];
  const hours = await buildHours(
    {
      ...scenario,
      timeline: [
        { at: quiet, records: [] },
        { at: first, records },
        { at: second, records },
      ],
    },
    second,
    seedTwo,
  );
  expect(hours.map(({ at }) => at)).toEqual([first, second]);
  for (const entry of hours) {
    expect(entry.totals).toMatchObject({ needs_action: 1, escalated: 1 });
    expect(entry.orders).toEqual([
      {
        order_id: "o-0001",
        level: "danger",
        action: "escalate",
        status: "escalated",
      },
    ]);
    expect(entry.districts).toEqual([
      expect.objectContaining({
        level: "danger",
        needs_action: 1,
        evidence: flood.evidence,
      }),
    ]);
    expect(entry.sources).toEqual(["jps"]);
  }
});
