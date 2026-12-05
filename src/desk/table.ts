import { filterOrders, type DeskOrder, type DeskQuery } from "./board";

const pageSizes = { desktop: 50, mobile: 20 };

export function orderPage(
  rows: DeskOrder[],
  query: DeskQuery,
  replanned: string[],
) {
  const filtered = filterOrders(rows, query, replanned);
  const requested = Number(query.ordersPage);
  const page =
    Number.isSafeInteger(requested) && requested > 0
      ? Math.min(
          requested,
          Math.max(1, Math.ceil(filtered.length / pageSizes.mobile)),
        )
      : 1;
  const desktopLimit = page * pageSizes.desktop;
  const mobileLimit = page * pageSizes.mobile;
  return {
    rows: filtered.slice(0, desktopLimit).map((row, index) => ({
      id: row.order.id,
      cod: row.order.cod,
      state: row.order.address.state,
      district: row.order.address.district,
      status: row.order.status,
      promise: row.order.promise_date,
      previousPromise: row.previousPromise,
      action: row.action,
      level: row.level,
      rowid: row.rowid,
      evidence: row.historicalEvidence ?? row.records[0]?.evidence,
      replyIntent: row.messages.findLast(({ direction }) => direction === "in")
        ?.intent,
      playbook: row.proposal?.playbook_id,
      version: row.proposal?.playbook_version,
      mobileHidden: index >= mobileLimit,
    })),
    options: {
      state: [...new Set(rows.map(({ order }) => order.address.state))].sort(),
      district: [
        ...new Set(rows.map(({ order }) => order.address.district)),
      ].sort(),
      action: [...new Set(rows.map(({ action }) => action))].sort(),
      status: [...new Set(rows.map(({ order }) => order.status))].sort(),
    },
    next: filtered.length > mobileLimit ? String(page + 1) : undefined,
    moreOnDesktop: filtered.length > desktopLimit,
  };
}

export type OrderPage = ReturnType<typeof orderPage>;
