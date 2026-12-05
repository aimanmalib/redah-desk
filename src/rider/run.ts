import { points } from "../../config/pickup-points.json";
import { threadFor } from "../chat/thread";
import type { Db } from "../db";
import { recordsById } from "../desk/stored";
import { latestProposals, type LatestProposal } from "../engine/audit";
import { now } from "../lib/clock";
import type {
  DisruptionEvidence,
  DisruptionRecord,
  Message,
  Order,
} from "../lib/types";
import { affectedOrders, orderById } from "../orders/queries";
import { compareLevels } from "../signals/derive";
import { activeRecordsByDistrict } from "../signals/store";

const instructionGroup = {
  hold: "hold",
  wait: "hold",
  pickup: "redirect",
  address: "redirect",
  deliver: "deliver",
} as const;

function instructionFor(
  order: Order,
  latest?: LatestProposal,
): keyof typeof instructionGroup {
  if (order.status === "escalated") return "hold";
  switch (latest?.action) {
    case "hold_at_hub":
      return order.status === "awaiting_buyer" ? "wait" : "hold";
    case "redirect_pickup_point":
      return "pickup";
    case "redirect_new_address":
      return "address";
    case "escalate":
      return "hold";
    default:
      return "deliver";
  }
}

function evidenceFor(db: Db, record?: DisruptionRecord) {
  if (!record || record.evidence) return record?.evidence ?? null;
  return (
    db
      .prepare<[string], Pick<DisruptionEvidence, "source" | "reading_at">>(
        `SELECT source, COALESCE(reading_at, fetched_at) AS reading_at FROM signals
    WHERE id IN (SELECT value FROM json_each(?)) ORDER BY julianday(reading_at) DESC LIMIT 1`,
      )
      .get(JSON.stringify(record.source_refs)) ?? null
  );
}

function parcelRow(
  db: Db,
  order: Order,
  open: boolean,
  latest: LatestProposal | undefined,
  districtRecord: DisruptionRecord | undefined,
) {
  const instruction = instructionFor(order, latest);
  const address = order.address;
  const point =
    instruction === "pickup"
      ? points.find(
          ({ id }) =>
            id === (order.pickup_point_id ?? latest?.proposal.pickup_point_id),
        )
      : undefined;
  const record =
    recordsById(db, latest?.proposal.disruption_ids ?? []).sort((a, b) =>
      compareLevels(b.level, a.level),
    )[0] ?? districtRecord;
  const reply = threadFor(db, order.id).findLast(
    ({ direction }) => direction === "in",
  );
  const person = order.status === "escalated" || latest?.action === "escalate";
  return {
    id: order.id,
    open,
    instruction,
    district: point?.district ?? address.district,
    street:
      point?.name ??
      [address.line, address.postcode, address.city].filter(Boolean).join(", "),
    reasonKey: person ? "rider.reason.person" : "rider.reason.normal",
    reason:
      !person && latest
        ? {
            reason_ms: latest.proposal.reason_ms,
            reason_en: latest.proposal.reason_en,
          }
        : null,
    evidence: evidenceFor(db, record),
    reply: reply
      ? ({
          id: reply.id,
          intent: reply.intent,
          place: reply.place,
        } satisfies Pick<Message, "id" | "intent" | "place">)
      : null,
  };
}

export function riderRun(db: Db, district: string, followed?: string) {
  return db.transaction(() => {
    const active = activeRecordsByDistrict(db, now()).get(district)?.[0];
    const orders = affectedOrders(db, [district]);
    const selected =
      followed && !orders.some(({ id }) => id === followed)
        ? orderById(db, followed)
        : null;
    if (
      selected?.status === "escalated" &&
      selected.address.district === district
    )
      orders.push(selected);

    const latest = new Map(
      latestProposals(db).map((entry) => [entry.order_id, entry]),
    );
    const counts = { hold: 0, redirect: 0, deliver: 0 };
    const rows = orders.map((order) => {
      const row = parcelRow(
        db,
        order,
        order.id === followed,
        latest.get(order.id),
        active,
      );
      if (order.status !== "escalated")
        counts[instructionGroup[row.instruction]]++;
      return row;
    });
    const groups = Object.keys(counts);
    rows.sort(
      (a, b) =>
        Number(b.open) - Number(a.open) ||
        groups.indexOf(instructionGroup[a.instruction]) -
          groups.indexOf(instructionGroup[b.instruction]),
    );
    return { district, level: active?.level ?? null, counts, rows };
  })();
}

export function riderDistricts(db: Db) {
  return db
    .prepare<[], { district: string }>(
      `SELECT DISTINCT json_extract(address, '$.district') AS district FROM orders
    WHERE status NOT IN ('delivered', 'failed', 'escalated') ORDER BY district`,
    )
    .all()
    .map(({ district }) => district);
}

export type RiderRun = ReturnType<typeof riderRun>;
