import type { DisruptionType, Signal } from "../lib/types";
import { laneStatuses, officialSources, type DeskOrder } from "./board";

export type LaneCause = DisruptionType | "reply" | null;
export type Lane = { ids: string[]; cause: LaneCause };
export type BoxSize = "large" | "medium" | "small";

export function laneBoxSize(
  counts: number[],
  columns: Record<BoxSize, number[]>,
  rows: Record<BoxSize, number>,
): BoxSize {
  const sizes: BoxSize[] = ["large", "medium", "small"];
  return (
    sizes.find((size) =>
      counts.every(
        (count, index) => count <= columns[size][index] * rows[size],
      ),
    ) ?? "small"
  );
}

export function laneChanges(
  first: Lane[],
  current: Lane[],
  viewingHour = false,
) {
  return current.map(({ ids, cause }, index) => {
    const delta = ids.length - first[index].ids.length;
    return viewingHour || delta === 0
      ? null
      : { delta, cause: delta > 0 ? cause : null };
  });
}

export function floorLanes(orders: DeskOrder[], sources: Signal["source"][]) {
  const sorted = [...orders].sort(
    (a, b) => (a.statusRowid ?? a.rowid) - (b.statusRowid ?? b.rowid),
  );
  const lanes = laneStatuses.map((status): Lane => {
    const rows = sorted.filter(
      ({ order, action }) =>
        order.status === status && action !== "deliver_as_normal",
    );
    const newest = rows.at(-1);
    const cause = newest?.messages.some(
      ({ direction, intent }) => direction === "in" && intent,
    )
      ? "reply"
      : (newest?.records.find(({ id }) =>
          newest.proposal?.disruption_ids.includes(id),
        )?.type ?? null);
    return {
      ids: rows.map(({ order }) => order.id),
      cause: newest?.laneCause === undefined ? cause : newest.laneCause,
    };
  });
  return {
    lanes,
    others: orders.filter(({ action }) => action === "deliver_as_normal")
      .length,
    lamps: officialSources.map((source) => ({
      source,
      lit: sources.includes(source),
    })),
  };
}
