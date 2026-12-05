import type { HourEntry } from "../lib/types";
import { clockTime } from "./format";

export function selectedHour(hours: HourEntry[], at?: string) {
  return hours.find((entry) => entry.at === at || clockTime(entry.at) === at);
}
