import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { readRunCode } from "../../src/compiler/code";
import { git } from "../../src/compiler/commands";
import { fakeRunner } from "../../src/compiler/fake/runner";
import { playbookPaths } from "../../src/compiler/input";
import { replayCompile } from "../../src/compiler/replay";
import { compile } from "../../src/compiler/run";
import { eventsFor, getRun } from "../../src/compiler/store";
import { checkout, input } from "./fixture";

let fixture: Awaited<ReturnType<typeof checkout>>;
const testResult = { ok: true, passed: 7, total: 7, output: "", stdout: "" };
const paths = playbookPaths("road-closure");
beforeEach(async () => {
  fixture = await checkout();
});
afterEach(() => {
  fixture.cleanup();
  vi.restoreAllMocks();
});

it("streams a recorded compile, commits its artifacts and replays its exact files", async () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  const { db, root, write } = fixture;
  write("src/engine/guard.ts", "desk changes\n");
  write("config/playbooks.json", '[{"id":"flood","enabled":true}]\n');
  const started = compile(db, input, {
    root,
    openPr: false,
    test: async () => testResult,
  });
  expect(getRun(db, started.runId)?.status).toBe("running");
  const { run, branch } = await started.completion;
  expect(run).toMatchObject({
    status: "green",
    files_changed: paths,
    tests_passed: 7,
  });
  expect(await git(root, "branch", "--show-current")).toBe("test\n");
  expect(await git(root, "show", `${branch?.branch}:src/engine/guard.ts`)).toBe(
    "original\n",
  );
  const registry = readFileSync(join(root, "config/playbooks.json"), "utf8");
  expect(JSON.parse(registry)).toEqual([
    { id: "flood", enabled: true },
    expect.objectContaining({ enabled: false, id: "road-closure" }),
  ]);
  expect(
    await git(root, "show", `${branch?.branch}:config/playbooks.json`),
  ).not.toContain("flood");
  expect(
    readFileSync(join(root, "decisions/road-closure.md"), "utf8"),
  ).toContain("> Closure notice");
  const events = eventsFor(db, run.id);
  expect(events.map(({ kind }) => kind)).toEqual([
    "todo_list",
    "file_change",
    "file_change",
    "command_execution",
    "agent_message",
    "file_guard",
    "tests",
    "registry",
    "branch",
  ]);
  expect(
    events.filter(({ kind }) => kind === "file_change").map(({ text }) => text),
  ).toEqual(paths);
  expect(events.find(({ kind }) => kind === "tests")?.text).toBe(
    "npm test 7/7",
  );

  const files = readRunCode(run, null, root);
  expect(files.map(({ path }) => path)).toEqual(paths);
  expect(() => readRunCode(run, "src/engine/guard.ts", root)).toThrow(
    "Path refused",
  );
  for (const path of [...paths, "decisions/road-closure.md"])
    rmSync(join(root, path));
  write("config/playbooks.json", "[]\n");
  const replay = await replayCompile(db, root, {
    branch: branch!.branch,
    pr: 42,
  });
  expect(replay.status).toBe("green");
  expect(eventsFor(db, replay.id)[0].text).toBe(
    "Replayed from the rehearsal run, PR #42",
  );
  expect(readRunCode(replay, null, root)).toEqual(files);
});

it("rejects and restores unrelated changes before running tests", async () => {
  const { db, root, write } = fixture;
  write("src/engine/guard.ts", "earlier edit");
  const test = vi.fn(async () => testResult);
  const { run } = await compile(db, input, {
    root,
    test,
    runner: {
      async *run(prompt, options) {
        write("src/engine/guard.ts", "forbidden edit");
        yield* fakeRunner.run(prompt, options);
      },
    },
  }).completion;
  expect(run).toMatchObject({
    status: "failed",
    error: "Changes outside the playbook: src/engine/guard.ts",
  });
  expect(readFileSync(join(root, "src/engine/guard.ts"), "utf8")).toBe(
    "earlier edit",
  );
  expect(existsSync(join(root, paths[0]))).toBe(false);
  expect(test).not.toHaveBeenCalled();
});

it("retries exactly once with the failing test output", async () => {
  const { db, root } = fixture;
  const prompts: string[] = [];
  const test = vi.fn(async () => ({
    ...testResult,
    ok: false,
    output: "Example test failed",
  }));
  const { run } = await compile(db, input, {
    root,
    test,
    runner: {
      async *run(prompt, options) {
        prompts.push(prompt);
        yield* fakeRunner.run(prompt, options);
      },
    },
  }).completion;
  expect(test).toHaveBeenCalledTimes(2);
  expect(prompts[1]).toContain("Example test failed");
  expect(run).toMatchObject({
    status: "failed",
    error: "npm test failed after retry",
  });
  expect(existsSync(join(root, paths[0]))).toBe(false);
});

it("ends a failed turn with the streamed message", async () => {
  const { db, root } = fixture;
  const { run } = await compile(db, input, {
    root,
    runner: {
      async *run() {
        yield { type: "turn.failed", error: { message: "Model unavailable" } };
      },
    },
  }).completion;
  expect(run).toMatchObject({ status: "failed", error: "Model unavailable" });
  expect(eventsFor(db, run.id)[0]).toMatchObject({
    kind: "turn.failed",
    text: "Model unavailable",
    status: "failed",
  });
});

it("restores generated files when the runner reaches the compile deadline", async () => {
  const { db, root, write } = fixture;
  const { run } = await compile(db, input, {
    root,
    timeoutSeconds: 0.01,
    runner: {
      async *run(_prompt, { signal }) {
        write(paths[0], "Unfinished playbook");
        await new Promise<void>((resolve) => {
          if (signal.aborted) resolve();
          else
            signal.addEventListener("abort", () => resolve(), { once: true });
        });
      },
    },
  }).completion;
  expect(run).toMatchObject({ status: "failed", error: "Compile timed out" });
  expect(existsSync(join(root, paths[0]))).toBe(false);
});
