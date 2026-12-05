import { levels } from "../../config/thresholds.json";
import type { DisruptionRecord, Level } from "../lib/types";

export function levelRank(level: Level): number {
  return levels.indexOf(level);
}

export function highestLevel(records: DisruptionRecord[]): Level | undefined {
  return records.reduce<Level | undefined>(
    (highest, record) =>
      !highest || levelRank(record.level) > levelRank(highest)
        ? record.level
        : highest,
    undefined,
  );
}
