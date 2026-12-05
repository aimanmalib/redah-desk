import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadRuns } from "../../src/built/runs";

const run = {
  lane: "desk",
  card: "T4",
  attempt: 1,
  started: "10:15",
  finished: null,
  result: "waited",
  tokens: null,
};
const date = "2026-12-05";
let directory: string;
let path: string;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "redah-built-"));
  path = join(directory, "codex-runs.json");
});

afterEach(() => rmSync(directory, { recursive: true, force: true }));

function writeLog(value: unknown) {
  writeFileSync(path, JSON.stringify(value));
}

describe("loadRuns", () => {
  it("returns null for missing files, malformed JSON and logs without a valid run", async () => {
    expect(await loadRuns(path)).toBeNull();
    writeFileSync(path, "{");
    expect(await loadRuns(path)).toBeNull();
    writeLog({ date, runs: [{ ...run, started: "24:30" }] });
    expect(await loadRuns(path)).toBeNull();
  });

  it("keeps valid rows and tolerates unknown keys and incomplete ancillary data", async () => {
    const compile = { started: "14:50", seconds: 72, tests: "72/72" };
    writeLog({
      date,
      runs: [
        { ...run, extra: true },
        { ...run, result: "other" },
      ],
      compiles: [compile, null],
      totals: { cards: 1, tokens: null, runs: "unknown", merges: 1 },
    });
    expect(await loadRuns(path)).toEqual({
      date,
      runs: [run],
      compiles: [compile],
      totals: {
        cards: 1,
        runs: null,
        sent_back: null,
        merges: 1,
        tests: null,
        tokens: null,
      },
    });
  });
});
