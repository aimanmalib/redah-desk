import { levels } from "../../config/thresholds.json";
import type { DisruptionRecord, DisruptionType, Level } from "../lib/types";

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

export function citedDisruptionType(
  records: DisruptionRecord[],
  evidenceIds: string[],
): DisruptionType {
  const cited = records.filter(({ id }) => evidenceIds.includes(id));
  const level = highestLevel(cited);
  return cited.find((record) => record.level === level)?.type ?? "other";
}
