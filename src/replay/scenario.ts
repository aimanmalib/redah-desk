import { z } from "zod";
import { hourMs } from "../engine/calendar";
import type { DisruptionRecord } from "../lib/types";

type Hour = { at: string; records: DisruptionRecord[] };

export interface Scenario {
  seed: number;
  timeline: Hour[];
}

export function activeAt(records: DisruptionRecord[], at: string) {
  const time = Date.parse(at);
  return records.filter(
    (record) =>
      (!record.status || record.status === "active") &&
      Date.parse(record.starts_at) <= time &&
      time < Date.parse(record.expires_at),
  );
}

export function* simulationHours(scenario: Scenario): Generator<Hour> {
  const [first, ...remaining] = scenario.timeline;
  let snapshot = first;
  let index = 0;
  let time = Date.parse(first.at);
  const end = Date.parse(scenario.timeline.at(-1)!.at);
  while (time <= end) {
    if (remaining[index] && Date.parse(remaining[index].at) === time) {
      snapshot = remaining[index++];
    }
    const at = new Date(time).toISOString();
    yield { at, records: activeAt(snapshot.records, at) };
    const next = remaining[index];
    time = Math.min(time + hourMs, next ? Date.parse(next.at) : Infinity);
  }
}

export const districtSchema = z.object({
  state: z.string().trim().min(1),
  district: z.string().trim().min(1),
});

export type District = z.infer<typeof districtSchema>;

export function districtKey({ state, district }: District) {
  return JSON.stringify([state.toUpperCase(), district.toUpperCase()]);
}
