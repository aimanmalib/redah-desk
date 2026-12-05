import { readFileSync } from "node:fs";
import { join } from "node:path";
import simulation from "../../config/sim.json";
import type { HourEntry, ReplayPolicy, ReplaySummary } from "../lib/types";
import { clockTime } from "./format";

function readReplayFile(suffix: string): unknown {
  const path = join(
    process.cwd(),
    "replay",
    `${simulation.scenario}-${suffix}.json`,
  );
  try {
    return JSON.parse(readFileSync(path, "utf8")) as unknown;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT")
      return null;
    throw error;
  }
}

export function readHours(): HourEntry[] {
  const data = readReplayFile("hours");
  return Array.isArray(data) ? (data as HourEntry[]).slice(-5) : [];
}

export function readReplay(): ReplaySummary[] {
  const policies: ReplayPolicy[] = ["agent", "deliver_anyway", "hold_all"];
  return policies.flatMap((policy) => {
    const row = readReplayFile(policy);
    return row &&
      typeof row === "object" &&
      "policy" in row &&
      row.policy === policy
      ? [row as ReplaySummary]
      : [];
  });
}

export function selectedHour(hours: HourEntry[], at?: string) {
  return hours.find((entry) => entry.at === at || clockTime(entry.at) === at);
}
