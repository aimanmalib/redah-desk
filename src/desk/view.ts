import { fixtureDesk, type DeskSnapshot } from "./_fixtures";
import { boardHeadline, type DeskOrder, type DeskQuery } from "./board";
import { clockTime } from "./format";

export function latestOrder(rows: DeskOrder[], id?: string) {
  return (
    rows.find(({ order }) => order.id === id) ??
    rows.reduce<DeskOrder | undefined>(
      (latest, row) => (!latest || row.rowid > latest.rowid ? row : latest),
      undefined,
    )
  );
}

export function followTarget(snapshot: DeskSnapshot, query: DeskQuery) {
  if (!query.order && query.follow === "bulletin") {
    const { bulletin, approval } = snapshot;
    const replanned =
      bulletin && approval?.sourceId === bulletin.sourceId
        ? latestOrder(
            snapshot.orders.filter(({ order }) =>
              approval.orderIds.includes(order.id),
            ),
          )
        : undefined;
    if (!replanned) return { kind: "bulletin" as const, bulletin };
    return { kind: "order" as const, row: replanned };
  }
  return {
    kind: "order" as const,
    row: latestOrder(snapshot.orders, query.order),
  };
}

export function deskView(snapshot: DeskSnapshot, at?: string) {
  const hour = snapshot.hours.find((hour) => clockTime(hour.at) === at);
  if (!hour) return { ...snapshot, viewingHour: false };
  const rows = new Map(snapshot.orders.map((row) => [row.order.id, row]));
  return {
    ...snapshot,
    at: hour.at,
    board: hour.districts,
    sources: hour.sources,
    viewingHour: true,
    orders: hour.orders.flatMap((item) => {
      const row = rows.get(item.order_id);
      return row
        ? [
            {
              ...row,
              action: item.action,
              level: item.level,
              order: { ...row.order, status: item.status },
            },
          ]
        : [];
    }),
  };
}

export function deskHeadline(_db: unknown, at?: string) {
  void _db;
  const { board, orders } = deskView(fixtureDesk(), at);
  return boardHeadline(board, orders);
}
