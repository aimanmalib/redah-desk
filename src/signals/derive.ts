import thresholds from "../../config/thresholds.json";
import { now } from "../lib/clock";
import type { DisruptionRecord, Level } from "../lib/types";
import { matchDistrict } from "./districts";
import type { StationReading } from "./jps";
import { hourMs, signalId } from "./source";

export { deriveMet } from "./met";

export function compareLevels(left: Level, right: Level): number {
  return thresholds.levels.indexOf(left) - thresholds.levels.indexOf(right);
}

export function highestByDistrict(
  records: DisruptionRecord[],
): DisruptionRecord[] {
  const highest = new Map<string, DisruptionRecord>();
  for (const record of records) {
    const key = JSON.stringify([record.state, record.district]);
    const previous = highest.get(key);
    if (
      !previous ||
      compareLevels(record.level, previous.level) > 0 ||
      (record.level === previous.level && record.starts_at > previous.starts_at)
    ) {
      highest.set(key, record);
    }
  }
  return [...highest.values()];
}

function exceeded(reading: StationReading): [Level, number] | null {
  if (reading.level === null) return null;
  const levels = [
    ["danger", reading.danger],
    ["warning", reading.warning],
    ["watch", reading.alert],
  ] as const;
  for (const [level, threshold] of levels) {
    if (threshold !== null && reading.level >= threshold)
      return [level, threshold];
  }
  return null;
}

export function deriveJps(
  readings: StationReading[],
  sourceId: string,
  at = now(),
  stale = false,
): DisruptionRecord[] {
  const records: DisruptionRecord[] = [];
  for (const reading of readings) {
    const {
      state,
      reading_at,
      station_name,
      station_id,
      level: value,
    } = reading;
    const crossed = exceeded(reading);
    if (!crossed || !reading_at || !reading.district || value === null)
      continue;
    const age = at.getTime() - Date.parse(reading_at);
    if (age < 0 || age >= thresholds.jps_expiry_hours * hourMs) continue;
    const district = matchDistrict(state, reading.district) ?? reading.district;
    const [level, threshold] = crossed;
    const confidence = stale
      ? thresholds.jps_stale_confidence
      : age < thresholds.jps_fresh_hours * hourMs
        ? thresholds.jps_fresh_confidence
        : thresholds.jps_old_confidence;
    records.push({
      id: signalId(
        "jps-record",
        state,
        district,
        station_id,
        reading_at,
        String(value),
        level,
      ),
      type: "flood",
      level,
      state,
      district,
      source_refs: [sourceId],
      confidence,
      starts_at: reading_at,
      expires_at: new Date(
        Date.parse(reading_at) + thresholds.jps_expiry_hours * hourMs,
      ).toISOString(),
      summary_ms: `${station_name} di ${district}: ${value} m`,
      summary_en: `${station_name} in ${district}: ${value} m`,
      created_by: "jps-rule",
      status: "active",
      evidence: {
        source: "jps",
        reading_at,
        station: station_name,
        value,
        threshold,
      },
    });
  }
  return highestByDistrict(records);
}
