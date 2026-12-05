import type { RiderRun } from "./run";

export function riderChanges(
  previous: RiderRun["rows"],
  next: RiderRun["rows"],
  alreadyChanged: ReadonlySet<string>,
) {
  const before = new Map(previous.map((row) => [row.id, row]));
  const changed = new Set(alreadyChanged);
  for (const row of next) {
    const old = before.get(row.id);
    if (
      !old ||
      old.instruction !== row.instruction ||
      old.street !== row.street ||
      old.district !== row.district ||
      old.reply?.id !== row.reply?.id
    ) {
      changed.add(row.id);
    }
  }
  return changed;
}
