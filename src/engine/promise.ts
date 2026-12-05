import type { DisruptionRecord, PlaybookContext } from "../lib/types";
import { addDays, localDate } from "./calendar";

export function holdPromise(
  original: string,
  records: DisruptionRecord[],
  config: PlaybookContext["config"]["promise"],
): { date: string; withinLimit: boolean } {
  const latestExpiry = Math.max(
    ...records.map(({ expires_at }) => Date.parse(expires_at)),
  );
  const handled = Number.isFinite(latestExpiry)
    ? addDays(localDate(latestExpiry), config.handling_days)
    : original;
  const date = handled > original ? handled : original;
  return { date, withinLimit: date <= addDays(original, config.max_hold_days) };
}
