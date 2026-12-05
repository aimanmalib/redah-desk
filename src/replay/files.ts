import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { z } from "zod";
import config from "../../config/sim.json";
import type { HourEntry, ReplayPolicy, ReplaySummary } from "../lib/types";
import { scenarioSchema } from "../orders/scenario";
import { policies } from "./metrics";
import { districtSchema, type Scenario } from "./scenario";
import type { SensitivityResult } from "./sensitivity";

function scenarioName(name: string): string {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name))
    throw new Error(`Invalid scenario name: ${name}`);
  return name;
}

export function scenarioPath(name: string): string {
  return join(process.cwd(), "data", "scenarios", `${scenarioName(name)}.json`);
}

export function replayPath(name: string, kind: ReplayPolicy | "hours" | "sensitivity"): string {
  return join(process.cwd(), "replay", `${scenarioName(name)}-${kind}.json`);
}

async function readOptional<T>(path: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path, "utf8")) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

async function writeArtifact(path: string, contents: string) {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, contents + "\n");
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true });
  }
}

export function writeJson(path: string, data: unknown) {
  return writeArtifact(path, JSON.stringify(data, null, 2));
}

export function writeHours(path: string, hours: HourEntry[]) {
  const rows = hours.map((hour) => `  ${JSON.stringify(hour)}`);
  return writeArtifact(path, `[\n${rows.join(",\n")}\n]`);
}

export function writeScenario(path: string, scenario: Scenario) {
  const rows = scenario.timeline.map((hour) => `    ${JSON.stringify(hour)}`);
  return writeArtifact(
    path,
    `{\n  "seed": ${scenario.seed},\n  "timeline": [\n${rows.join(",\n")}\n  ]\n}`,
  );
}

export async function loadScenario(name: string) {
  return scenarioSchema.parse(
    JSON.parse(await readFile(scenarioPath(name), "utf8")),
  );
}

export async function loadLabels(name: string) {
  const path = join(
    process.cwd(),
    "data",
    "scenarios",
    `${scenarioName(name)}.labels.json`,
  );
  const input = await readOptional<unknown>(path);
  return input === null ? null : z.array(districtSchema).parse(input);
}

export async function readHours(name = config.scenario): Promise<HourEntry[]> {
  return (await readOptional<HourEntry[]>(replayPath(name, "hours"))) ?? [];
}

export async function readLatest(
  name = config.scenario,
): Promise<ReplaySummary[]> {
  const results = await Promise.all(
    policies.map((policy) =>
      readOptional<ReplaySummary>(replayPath(name, policy)),
    ),
  );
  return results.filter((result) => result !== null);
}

export async function readSensitivity(
  name = config.scenario,
): Promise<SensitivityResult[]> {
  return (await readOptional<SensitivityResult[]>(replayPath(name, "sensitivity"))) ?? [];
}
