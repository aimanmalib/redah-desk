import { laneNames, laneStatuses, type DeskOrder } from "../desk/board";
import type { Translate } from "../desk/format";
import { noteData } from "../desk/note";
import { latestOrder } from "../desk/view";

export function visitorNote(rows: DeskOrder[], id: string, t: Translate) {
  const row = latestOrder(rows, id);
  if (
    row?.order.id !== id ||
    !row.messages.some(
      ({ direction, order_id }) => direction === "in" && order_id === id,
    )
  )
    return;

  const note = noteData(row, t);
  if (!note) return;

  const lane =
    laneNames[laneStatuses.findIndex((status) => status === row.order.status)];
  return {
    lines: note.lines.slice(-5),
    stamp: note.stamp,
    lane: lane ? t(`ops.lane.${lane}`) : undefined,
  };
}
