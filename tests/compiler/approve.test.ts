import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  approve,
  enginePending,
  latestApproval,
} from "../../src/compiler/approvals";
import { now } from "../../src/lib/clock";
import { createRun, eventsFor } from "../../src/compiler/store";
import { checkout } from "./fixture";

let fixture: Awaited<ReturnType<typeof checkout>>;
beforeEach(async () => {
  fixture = await checkout();
});
afterEach(() => fixture.cleanup());

function replanner(ok = true) {
  return {
    accept: vi.fn(async () => ({ ok, output: "Acceptance output" })),
    setEnabled: vi.fn(async () => {}),
    replan: vi.fn(async (ids: string[]) => ({
      replanned_order_ids: ids,
      replanned_count: ids.length,
      promise_moved_count: ids.length,
    })),
  };
}

it("accepts first, enables, replans affected orders and saves the result", async () => {
  const { db, root, write } = fixture;
  const run = createRun(db, "road_closure");
  run.finish([]);
  write("tests/acceptance/road-closure.test.ts", 'getPlaybook("road-closure")');
  const starts = new Date(now().getTime() - 1000).toISOString();
  const expires = new Date(now().getTime() + 1000).toISOString();
  db.prepare(
    `INSERT INTO disruption_records
    (id, type, level, state, district, source_refs, confidence, starts_at, expires_at, summary_ms, summary_en, created_by)
    VALUES ('record', 'road_closure', 'warning', 'Kelantan', 'Jeli', '[]', 1, ?, ?, '', '', 'test')`,
  ).run(starts, expires);
  const addOrder = db.prepare(`INSERT INTO orders
    (id, seller_id, buyer_id, buyer_name, buyer_lang, buyer_phone_masked, address, hub_id, items_summary, value_rm, cod, status, promise_date, created_at)
    VALUES (?, 'seller', 'buyer', 'Buyer', 'en', '', ?, '', '', 0, 0, 'open', ?, ?)`);
  for (const [id, district] of [
    ["affected", "Jeli"],
    ["outside", "Kuala Krai"],
  ]) {
    addOrder.run(
      id,
      JSON.stringify({ state: "Kelantan", district }),
      expires,
      starts,
    );
  }
  const engine = replanner();
  const result = await approve(db, run.id, engine, root);
  expect(engine.accept).toHaveBeenCalledBefore(engine.setEnabled);
  expect(engine.setEnabled).toHaveBeenCalledBefore(engine.replan);
  expect(engine.setEnabled).toHaveBeenCalledWith("road-closure", true);
  expect(engine.replan).toHaveBeenCalledWith(["affected"]);
  expect(latestApproval(db)).toEqual(result);
  expect(result).toMatchObject({
    replanned_order_ids: ["affected"],
    replanned_count: 1,
    promise_moved_count: 1,
  });
  const events = eventsFor(db, run.id);
  expect(events.slice(0, 5).map(({ text }) => text.slice(0, 2))).toEqual([
    "b1",
    "b2",
    "b3",
    "b4",
    "b5",
  ]);
  expect(events.slice(5).map(({ kind }) => kind)).toEqual(["enable", "replan"]);
});

it("refuses when the acceptance file is missing or the suite fails", async () => {
  const { db, root, write } = fixture;
  const run = createRun(db, "road_closure");
  run.finish([]);
  const engine = replanner(false);
  await expect(approve(db, run.id, engine, root)).rejects.toThrow(
    "No acceptance test names road-closure",
  );
  expect(engine.accept).not.toHaveBeenCalled();
  write("tests/acceptance/road-closure.test.ts", 'getPlaybook("road-closure")');
  await expect(approve(db, run.id, engine, root)).rejects.toThrow(
    "Acceptance tests failed",
  );
  expect(engine.setEnabled).not.toHaveBeenCalled();
  expect(engine.replan).not.toHaveBeenCalled();
  expect(latestApproval(db)).toBeNull();
});

it("reports that the production engine is pending T6b", async () => {
  await expect(enginePending.accept()).rejects.toThrow("engine not merged yet");
});
