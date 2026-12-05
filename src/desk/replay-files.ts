import { statSync } from "node:fs";
import config from "../../config/sim.json";
import { readHours, readLatest, replayPath } from "../replay/files";
import { policies } from "../replay/metrics";

function cachedFiles<T>(paths: () => string[], read: () => Promise<T>) {
  let cached: { key: string; value: Promise<T> } | undefined;
  return () => {
    const key = paths()
      .map((path) => {
        const stat = statSync(path, { bigint: true, throwIfNoEntry: false });
        return stat && `${stat.ino}:${stat.mtimeNs}:${stat.ctimeNs}`;
      })
      .join("\n");
    if (cached?.key === key) return cached.value;
    const value = read().catch((error: unknown) => {
      if (cached?.value === value) cached = undefined;
      throw error;
    });
    cached = { key, value };
    return value;
  };
}

export const deskHours = cachedFiles(
  () => [replayPath(config.scenario, "hours")],
  readHours,
);
export const deskReplaySummaries = cachedFiles(
  () => policies.map((policy) => replayPath(config.scenario, policy)),
  readLatest,
);
