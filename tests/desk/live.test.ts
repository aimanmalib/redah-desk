import { afterEach, expect, it, vi } from "vitest";
import { createRun } from "../../src/compiler/store";
import { openDb } from "../../src/db";
import { normaliseBulletin } from "../../src/signals/normaliser";
import { saveSignal, upsertRecords } from "../../src/signals/store";
import { readDesk } from "../../src/desk/live";
import { now } from "../../src/lib/clock";

vi.mock("../../src/replay/files", async (original) => ({
  ...(await original<typeof import("../../src/replay/files")>()),
  readHours: async () => [],
  readLatest: async () => [{ policy: "agent", late_orders: 8 }],
}));

afterEach(() => vi.unstubAllEnvs());

it("reads the latest bulletin, compile run and replay results from their stores", async () => {
  const db = openDb(":memory:");
  vi.stubEnv("REDAH_FAKE_MODEL", "1");
  try {
    for (const text of ["Earlier bulletin", "Newest bulletin"]) {
      const { signal, records } = await normaliseBulletin({
        text,
        source: "desk",
        pasted_at: now().toISOString(),
      });
      saveSignal(db, signal);
      upsertRecords(db, records);
    }
    const older = createRun(db, "road_closure");
    const latest = createRun(db, "other");
    const snapshot = await readDesk(db);
    expect(snapshot.bulletin?.text).toBe("Newest bulletin");
    expect(snapshot.bulletin?.records).toHaveLength(1);
    expect(snapshot.compile?.run.id).toBe(latest.id);
    expect((await readDesk(db, older.id)).compile?.run.id).toBe(older.id);
    expect(snapshot.replay).toMatchObject([
      { policy: "agent", late_orders: 8 },
    ]);
  } finally {
    db.close();
  }
});

it("uses approved order ids and only associates an approval with its source bulletin", async () => {
  const db = openDb(":memory:");
  vi.stubEnv("REDAH_FAKE_MODEL", "1");
  try {
    const result = await normaliseBulletin({
      text: "Source bulletin",
      source: "desk",
      pasted_at: now().toISOString(),
    });
    saveSignal(db, result.signal);
    upsertRecords(db, result.records);

    const run = createRun(db, "other");
    run.finish([], { passed: 1, total: 1 });
    db.prepare(
      "UPDATE compile_runs SET replanned_order_ids = ?, replanned_count = 1 WHERE id = ?",
    ).run(JSON.stringify(["order-1"]), run.id);
    run.log.add("replan", "Replanned one order");
    const playbooks = [
      {
        id: "other",
        version: 1,
        enabled: true,
        priority: 0,
        approved_by: "operator",
        approved_at: now().toISOString(),
        meta: {
          id: "other",
          version: 1,
          disruption_types: ["other" as const],
          citations: [result.signal.id],
          description_ms: "",
          description_en: "",
        },
      },
    ];
    const snapshot = await readDesk(
      db,
      undefined,
      undefined,
      undefined,
      playbooks,
    );
    expect(snapshot.approval).toEqual({
      sourceId: result.signal.id,
      orderIds: ["order-1"],
    });

    const newer = await normaliseBulletin({
      text: "New bulletin of the same type",
      source: "desk",
      pasted_at: now().toISOString(),
    });
    saveSignal(db, newer.signal);
    upsertRecords(db, newer.records);
    const updated = await readDesk(
      db,
      undefined,
      undefined,
      undefined,
      playbooks,
    );
    expect(updated.approval).toEqual({ sourceId: null, orderIds: ["order-1"] });
  } finally {
    db.close();
  }
});
