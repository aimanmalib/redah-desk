import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { resetDemoFiles } from "../../src/compiler/demo-files";
import { fakeRunner } from "../../src/compiler/fake/runner";
import { decisionPath, registry } from "../../src/compiler/files";
import { compileInput, playbookPaths } from "../../src/compiler/input";
import { createReplanner } from "../../src/compiler/replanner";
import { compile } from "../../src/compiler/run";
import { setRegisteredEnabled } from "../../src/compiler/set-enabled";
import { decideOrders, summarize } from "../../src/engine/loop";
import {
  affectedOrders,
  orderById,
  updateOrder,
} from "../../src/orders/queries";
import { seedOrders } from "../../src/orders/seed";
import { normaliseBulletin } from "../../src/signals/normaliser";
import {
  activeRecordsByDistrict,
  saveSignal,
  upsertRecords,
} from "../../src/signals/store";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { approve, latestApproval } from "../../src/compiler/approvals";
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
  expect(events.slice(5).map(({ kind }) => kind)).toEqual([
    "enable",
    "learned",
    "replan",
  ]);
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

it("approves the fake compile through the real registry and engine", async () => {
  const { db, root, write } = fixture;
  const project = process.cwd();
  const bulletin = readFileSync(
    join(project, "data/fixtures/bulletin-landslide.txt"),
    "utf8",
  );
  vi.stubEnv("REDAH_OFFLINE", "1");
  try {
    const orders = seedOrders(db);
    const { signal, records } = await normaliseBulletin({
      text: bulletin,
      source: "fixture",
      pasted_at: now().toISOString(),
    });
    expect(records).toHaveLength(4);
    expect(records.every(({ status }) => status === "active")).toBe(true);
    saveSignal(db, signal);
    upsertRecords(db, records);

    write(
      "tests/acceptance/road-closure.test.ts",
      'getPlaybook("road-closure")',
    );
    const { run } = await compile(
      db,
      compileInput.parse({ bulletin, records }),
      {
        root,
        runner: fakeRunner,
        test: async () => ({
          ok: true,
          output: "",
          stdout: "",
          passed: 1,
          total: 1,
        }),
        commit: async () => ({
          branch: "fixture",
          pullRequest: null,
          message: "Fixture compile",
        }),
      },
    ).completion;
    expect(run.status, run.error ?? "").toBe("green");
    expect(registry(root)).toEqual([
      expect.objectContaining({ enabled: false }),
    ]);

    copyEngineDependencies(project, root);
    const call = vi.fn(async (args: readonly string[]) => {
      const decisions = await decideOrders(db, args.slice(1), { queries });
      return {
        ...summarize(decisions),
        replannedOrderIds: decisions.map(({ orderId }) => orderId),
        decisions,
      };
    });
    const replanner = createReplanner(setRegisteredEnabled, call);
    replanner.accept = async () => ({ ok: true, output: "Fixture acceptance" });
    const expected = orders.filter(({ address }) =>
      records.some(
        ({ state, district }) =>
          state === address.state && district === address.district,
      ),
    );
    expect(new Set(expected.map(({ address }) => address.district)).size).toBe(
      4,
    );

    const cwd = vi.spyOn(process, "cwd").mockReturnValue(root);
    try {
      const result = await approve(db, run.id, replanner, root);
      const ids = expected.map(({ id }) => id).sort();
      expect(call).toHaveBeenCalledExactlyOnceWith(["decide", ...ids]);
      expect(result.replanned_order_ids).toEqual(ids);
      expect(result.replanned_count).toBe(ids.length);
      const moved = expected.filter((before) => {
        const after = orderById(db, before.id)!;
        expect(
          after.status,
          JSON.stringify(
            db
              .prepare("SELECT proposal FROM audit_entries WHERE order_id = ?")
              .get(before.id),
          ),
        ).toBe("held");
        expect(after.promise_date >= before.promise_date).toBe(true);
        return after.promise_date !== before.promise_date;
      });
      expect(moved.length).toBeGreaterThan(0);
      expect(result.promise_moved_count).toBe(moved.length);
      expect(latestApproval(db)).toEqual(result);
    } finally {
      cwd.mockRestore();
    }
    expect(registry(root)).toEqual([
      expect.objectContaining({ enabled: true }),
    ]);
    await resetDemoFiles(db, root);
    expect(registry(root)).toEqual([]);
    for (const path of [
      ...playbookPaths("road-closure"),
      decisionPath("road-closure"),
    ])
      expect(existsSync(join(root, path))).toBe(false);
  } finally {
    vi.unstubAllEnvs();
  }
}, 30_000);

const queries = {
  affectedOrders,
  orderById,
  updateOrder,
  activeRecordsByDistrict,
};

function copyEngineDependencies(project: string, root: string) {
  for (const path of ["src/engine/calendar.ts", "src/engine/promise.ts"]) {
    const target = join(root, path);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(project, path), target);
  }
}
