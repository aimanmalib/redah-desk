import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import config from "../../config/sim.json";
import { GET as getHours } from "../../app/api/replay/hours/route";
import { GET as getLatest } from "../../app/api/replay/latest/route";
import { replayPath, writeHours, writeJson } from "../../src/replay/files";
import { buildHours } from "../../src/replay/hours";
import { runScenario } from "../../src/replay/runner";
import { scenario, second, seedTwo } from "./fixture";

it("serves the written artifacts in policy order and returns empty lists for missing files", async () => {
  const hours = await buildHours(scenario, second, seedTwo);
  const results = await runScenario(scenario, { seed: seedTwo });
  const directory = await mkdtemp(join(tmpdir(), "redah-replay-"));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(directory);
  try {
    expect(await (await getHours()).json()).toEqual([]);
    expect(await (await getLatest()).json()).toEqual([]);
    await writeHours(replayPath(config.scenario, "hours"), hours);
    for (const result of results) {
      await writeJson(replayPath(config.scenario, result.policy), result);
    }
    expect(await (await getHours()).json()).toEqual(hours);
    expect(await (await getLatest()).json()).toEqual(results);
  } finally {
    cwd.mockRestore();
    await rm(directory, { recursive: true, force: true });
  }
});
