import { afterEach, beforeEach, expect, it, vi } from "vitest";
import shipped from "../../config/playbooks.json";
import { approve } from "../../src/compiler/approvals";
import { resetDemoData } from "../../src/compiler/demo-state";
import { fakeRunner } from "../../src/compiler/fake/runner";
import { registry } from "../../src/compiler/files";
import { handledKinds } from "../../src/compiler/learned";
import { compile } from "../../src/compiler/run";
import { createRun, eventsFor, getRun } from "../../src/compiler/store";
import { checkout, input } from "./fixture";

let fixture: Awaited<ReturnType<typeof checkout>>;

beforeEach(async () => {
  fixture = await checkout();
  fixture.write("config/playbooks.json", JSON.stringify(shipped));
  fixture.write(
    "tests/acceptance/road-closure.test.ts",
    'getPlaybook("road-closure")',
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  fixture.cleanup();
});

const counts = {
  replanned_order_ids: [],
  replanned_count: 0,
  promise_moved_count: 0,
};

function replanner() {
  return {
    accept: async () => ({ ok: true, output: "" }),
    setEnabled: vi.fn(async (id: string, enabled: boolean) => {
      const entries = registry(fixture.root).map((entry) =>
        entry.id === id ? { ...entry, enabled } : entry,
      );
      fixture.write("config/playbooks.json", JSON.stringify(entries));
    }),
    replan: vi.fn(async () => counts),
  };
}

it("counts each handled type once and ignores disabled entries", () => {
  const entries = [
    ...shipped,
    { ...shipped[0], version: 2 },
    { ...shipped[0], id: "road-closure", enabled: false },
  ];
  expect(handledKinds(entries)).toBe(2);
});

it("records growth after the fake compile, skips a second approval and clears the row on reset", async () => {
  const { db, root } = fixture;
  const { run } = await compile(db, input, {
    root,
    runner: fakeRunner,
    test: async () => ({
      ok: true,
      output: "",
      stdout: "",
      passed: 1,
      total: 1,
    }),
    commit: async () => ({ branch: "fixture", pullRequest: null, message: "" }),
  }).completion;
  expect(run.status, run.error ?? "").toBe("green");
  await approve(db, run.id, replanner(), root);
  const tail = eventsFor(db, run.id).slice(-3);
  expect(tail.map(({ kind }) => kind)).toEqual(["enable", "learned", "replan"]);
  expect(JSON.parse(tail[1].text)).toEqual({ before: 2, after: 3 });

  const next = createRun(db, run.record_type);
  next.finish([]);
  await approve(db, next.id, replanner(), root);
  expect(
    eventsFor(db, next.id)
      .slice(-2)
      .map(({ kind }) => kind),
  ).toEqual(["enable", "replan"]);

  vi.stubEnv("REDAH_OFFLINE", "1");
  await resetDemoData(db);
  expect(eventsFor(db, run.id)).toEqual([]);
  expect(getRun(db, run.id)).toBeUndefined();
});

it("still enables and replans if the coverage computation throws", async () => {
  const { db, root, write } = fixture;
  const run = createRun(db, "road_closure");
  run.finish([]);
  write("config/playbooks.json", "{");
  const engine = replanner();
  engine.setEnabled.mockResolvedValue(undefined);

  await expect(approve(db, run.id, engine, root)).resolves.toEqual({
    run_id: run.id,
    playbook_id: "road-closure",
    ...counts,
  });
  expect(engine.setEnabled).toHaveBeenCalledWith("road-closure", true);
  expect(engine.replan).toHaveBeenCalledOnce();
  expect(
    eventsFor(db, run.id)
      .slice(-2)
      .map(({ kind }) => kind),
  ).toEqual(["enable", "replan"]);
});

it("still replans if writing the learned event fails", async () => {
  const { db, root } = fixture;
  const run = createRun(db, "road_closure");
  run.finish([]);
  db.exec(`
    CREATE TRIGGER reject_learned BEFORE INSERT ON compile_events
    WHEN NEW.kind = 'learned' BEGIN
      SELECT RAISE(ABORT, 'learned event could not be written');
    END;
  `);
  const engine = replanner();

  await expect(approve(db, run.id, engine, root)).resolves.toEqual({
    run_id: run.id,
    playbook_id: "road-closure",
    ...counts,
  });
  expect(engine.replan).toHaveBeenCalledOnce();
  expect(
    eventsFor(db, run.id)
      .slice(-2)
      .map(({ kind }) => kind),
  ).toEqual(["enable", "replan"]);
});
