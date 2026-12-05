import { malaysiaTimestamp } from "./format";
import type {
  DisruptionRecord,
  HourEntry,
  Message,
  Order,
  Proposal,
  Signal,
} from "../lib/types";

export type District = HourEntry["districts"][number] & {
  type?: DisruptionRecord["type"];
};
export type DeskOrder = {
  order: Order;
  action: Proposal["action"];
  level: NonNullable<Proposal["level"]>;
  rowid: number;
  statusRowid?: number;
  changedOrder?: boolean;
  changedRowid?: number;
  laneCause?: DisruptionRecord["type"] | "reply" | null;
  proposal: Proposal | null;
  historicalEvidence?: HourEntry["districts"][number]["evidence"];
  jkmEvidence?: DisruptionRecord["evidence"];
  records: DisruptionRecord[];
  messages: Message[];
  at: string;
  previousPromise: string;
  guardReason?: string;
  human?: string;
};

export const laneStatuses = [
  "awaiting_buyer",
  "held",
  "redirected",
  "escalated",
] as const;
export const laneNames = ["asked", "held", "redirected", "escalated"] as const;
export const officialSources = [
  "jps",
  "jkm",
  "met",
] as const satisfies Signal["source"][];

export function boardHeadline(board: District[], orders: DeskOrder[]) {
  const types = new Set(
    board.map((district) => district.type ?? district.evidence?.type),
  );
  const [type] = types;
  const needsAction = orders.filter(
    ({ action }) => action !== "deliver_as_normal",
  );
  return {
    key: !board.length
      ? "ops.headline.clear"
      : types.size === 1 && type && type !== "other"
        ? "ops.headline.one"
        : "ops.headline.many",
    type: types.size === 1 ? (type ?? null) : null,
    orders: needsAction.length,
    districts: board.length,
    responses: laneStatuses.map(
      (status) =>
        needsAction.filter(({ order }) => order.status === status).length,
    ),
  };
}

export function deskReport(
  headline: ReturnType<typeof boardHeadline>,
  at: string,
) {
  return {
    type: "redah:desk" as const,
    at: malaysiaTimestamp(at),
    orders: headline.orders,
    districts: headline.districts,
  };
}

export type DeskQuery = Record<string, string | undefined>;

export function opsLink(query: DeskQuery, changes: DeskQuery = {}, hash = "") {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...query, ...changes })) {
    if (value) params.set(key, value);
  }
  return `/ops${params.size ? `?${params}` : ""}${hash ? `#${hash}` : ""}`;
}

const severity = { danger: 0, warning: 1, watch: 2 };

export function filterOrders(
  rows: DeskOrder[],
  query: DeskQuery,
  replanned: string[] = [],
) {
  const ids = new Set(replanned);
  return rows
    .filter(
      ({ order, action, level }) =>
        (query.replanned === "1"
          ? ids.has(order.id)
          : action !== "deliver_as_normal" ||
            (query.watch === "1" && level === "watch")) &&
        (!query.state || order.address.state === query.state) &&
        (!query.district || order.address.district === query.district) &&
        (!query.action || action === query.action) &&
        (!query.status || order.status === query.status),
    )
    .sort(
      (a, b) =>
        severity[a.level] - severity[b.level] ||
        a.order.promise_date.localeCompare(b.order.promise_date),
    );
}

export function changedOrders(rows: DeskOrder[], first: number) {
  return rows.filter(({ rowid }) => rowid > first);
}
