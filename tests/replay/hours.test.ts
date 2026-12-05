import { expect, it, vi } from "vitest";
import clock from "../../config/clock.json";
import { checkDemoState, resetDemoData } from "../../src/compiler/demo-state";
import { openDb } from "../../src/db";
import { loadScenario, readHours } from "../../src/replay/files";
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

it("matches the recorded desk at demo_now in the last generated and committed hour", async () => {
  vi.stubEnv("REDAH_OFFLINE", "1");
  const db = openDb(":memory:");
  try {
    await resetDemoData(db);
    const desk = checkDemoState(db);
    const window = "window-2026-11-17";
    const recorded = await loadScenario(window);
    const last = recorded.timeline.findLast(
      ({ at }) => Date.parse(at) <= Date.parse(clock.demo_now),
    )!;
    const [generated] = await buildHours(
      { ...recorded, timeline: [last] },
      clock.demo_now,
    );
    expect(generated.totals).toMatchObject({
      needs_action: desk.needsAction,
      awaiting_buyer: desk.asked,
      held: desk.held,
      redirected: desk.redirected,
      escalated: desk.escalated,
    });
    const deskDistricts = db.prepare(`
      SELECT json_extract(address, '$.state') AS state,
             json_extract(address, '$.district') AS district,
             count(*) AS needs_action
      FROM orders
      WHERE status IN ('awaiting_buyer', 'held', 'redirected', 'escalated')
      GROUP BY state, district
    `).all();
    expect(
      generated.districts
        .filter(({ needs_action }) => needs_action > 0)
        .map(({ state, district, needs_action }) => ({
          state,
          district,
          needs_action,
        })),
    ).toEqual(expect.arrayContaining(deskDistricts));
    expect(deskDistricts).toHaveLength(desk.needsActionDistricts);
    expect((await readHours(window)).at(-1)).toEqual(generated);
  } finally {
    db.close();
    vi.unstubAllEnvs();
  }
}, 30_000);
