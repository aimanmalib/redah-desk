import type { DeskSnapshot } from "./_fixtures";
import type { Db } from "../db";
import { liveHeadlineData } from "./live";
import { boardHeadline, type DeskOrder, type DeskQuery } from "./board";
import { selectedHour } from "./replay";
import { readHours } from "../replay/files";

export function latestOrder(rows: DeskOrder[], id?: string) {
  if (id) return rows.find(({ order }) => order.id === id);
  return rows
    .filter(({ changedOrder }) => changedOrder !== false)
    .reduce<DeskOrder | undefined>(
      (latest, row) =>
        !latest ||
        (row.changedRowid ?? row.rowid) > (latest.changedRowid ?? latest.rowid)
          ? row
          : latest,
      undefined,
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
  const hour = selectedHour(snapshot.hours, at);
  if (!hour) return { ...snapshot, viewingHour: false };
  const orders = new Map(snapshot.orders.map(({ order }) => [order.id, order]));
  for (const order of snapshot.historicalOrders ?? [])
    orders.set(order.id, order);
  const evidence = new Map(
    hour.districts.map((district) => [
      JSON.stringify([district.state, district.district]),
      district.evidence,
    ]),
  );
  return {
    ...snapshot,
    at: hour.at,
    board: hour.districts,
    sources: hour.sources,
    viewingHour: true,
    orders: hour.orders.flatMap((item): DeskOrder[] => {
      const order = orders.get(item.order_id);
      if (!order) return [];
      return [
        {
          order: { ...order, status: item.status },
          action: item.action,
          level: item.level,
          rowid: 0,
          proposal: null,
          records: [],
          messages: [],
          at: hour.at,
          previousPromise: order.promise_date,
          historicalEvidence: evidence.get(
            JSON.stringify([order.address.state, order.address.district]),
          ),
        },
      ];
    }),
  };
}

export async function deskHeadline(db: Db, at?: string) {
  const hour = at && selectedHour(await readHours(), at);
  if (hour) {
    return {
      ...boardHeadline(hour.districts, []),
      orders: hour.totals.needs_action,
      responses: [
        hour.totals.awaiting_buyer,
        hour.totals.held,
        hour.totals.redirected,
        hour.totals.escalated,
      ],
    };
  }
  const { board, orders } = liveHeadlineData(db);
  return boardHeadline(board, orders);
}
