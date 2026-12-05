import clock from "../../config/clock.json";
import { eventsFor } from "../compiler/store";
import { latestApproval } from "../compiler/approvals";
import { openDb, type Db } from "../db";
import { openEscalations } from "../engine/apply";
import { latestProposals } from "../engine/audit";
import { listPlaybooks } from "../engine/child";
import { originalPromise } from "../engine/history";
import { mode, now } from "../lib/clock";
import type { DisruptionRecord, Signal } from "../lib/types";
import { affectedOrders, orderWithAudit } from "../orders/queries";
import { activeRecordsByDistrict, latestSignals } from "../signals/store";
import type { DeskSnapshot } from "./_fixtures";
import type { DeskOrder, District } from "./board";
import { selectedHour } from "./replay";
import {
  approvalSource,
  auditRevisions,
  latestBulletin,
  latestRun,
  orderMessages,
  recordsById,
} from "./stored";
import { readHours, readLatest } from "../replay/files";

function clockAt() {
  return mode() === "recorded"
    ? clock.demo_now
    : now().toISOString().replace("Z", "+00:00");
}

function decisionRows(
  db: Db,
  active: Map<string, DisruptionRecord[]>,
  queued: string[],
  followed?: string,
): DeskOrder[] {
  const proposals = latestProposals(db);
  const relevant = new Set(
    affectedOrders(db, [...active.keys()]).map(({ id }) => id),
  );
  queued.forEach((id) => relevant.add(id));
  if (followed) relevant.add(followed);
  return proposals.flatMap(({ action, rowid, order_id, level }) => {
    if (!relevant.has(order_id) && action === "deliver_as_normal") return [];
    const history = orderWithAudit(db, order_id);
    if (!history || ["delivered", "failed"].includes(history.order.status))
      return [];
    const { order, audit } = history;
    const messages = orderMessages(db, order_id);
    const { entry, statusEntry, changedRowid, replyCausedStatus } =
      auditRevisions(db, order, audit, messages);
    if (!entry) return [];
    const districtRecords =
      active.get(entry.order_before.address.district) ?? [];
    const records = recordsById(db, entry.disruption_ids);
    const statusRecords =
      statusEntry && statusEntry.id !== entry.id
        ? recordsById(db, statusEntry.disruption_ids)
        : records;
    return [
      {
        order,
        action,
        rowid,
        statusRowid: statusEntry?.rowid,
        changedOrder: changedRowid > 0,
        changedRowid,
        laneCause: replyCausedStatus
          ? "reply"
          : (statusRecords[0]?.type ?? null),
        level: level ?? districtRecords[0]?.level ?? "watch",
        at: entry.at,
        proposal: entry.proposal,
        records,
        messages,
        jkmEvidence: districtRecords.find(
          ({ evidence }) => evidence?.source === "jkm",
        )?.evidence,
        previousPromise: originalPromise(db, order),
        guardReason: entry.guard_result.ok
          ? undefined
          : entry.guard_result.reason,
        human: entry.actor.startsWith("human:")
          ? entry.actor.slice(6)
          : undefined,
      },
    ];
  });
}

function districtRows(
  active: Map<string, DisruptionRecord[]>,
  rows: DeskOrder[],
): District[] {
  const counts = new Map<string, number>();
  for (const { order, action } of rows) {
    if (action !== "deliver_as_normal")
      counts.set(
        order.address.district,
        (counts.get(order.address.district) ?? 0) + 1,
      );
  }
  return [...active]
    .flatMap(([district, [record]]) =>
      record && record.state && record.level !== "watch"
        ? [
            {
              district,
              state: record.state,
              level: record.level,
              type: record.type,
              evidence: record.evidence ?? null,
              needs_action: counts.get(district) ?? 0,
            },
          ]
        : [],
    )
    .sort(
      (a, b) =>
        b.needs_action - a.needs_action || a.district.localeCompare(b.district),
    );
}

function readSignals(db: Db, at: string) {
  const readings = latestSignals(db, at);
  const signal = (
    id: string,
    source: Signal["source"],
    reading_at: string,
    raw: string,
    stale = false,
  ): Signal => ({ id, source, fetched_at: at, reading_at, raw, stale });
  return [
    ...readings.jps.flatMap((row, index) =>
      row.reading_at
        ? [
            signal(
              `jps-${index}`,
              "jps",
              row.reading_at,
              row.station_name,
              row.stale,
            ),
          ]
        : [],
    ),
    ...readings.met.map((row) =>
      signal(row.id, "met", row.reading_at, row.evidence?.title ?? ""),
    ),
    ...readings.jkm.map((row, index) =>
      signal(`jkm-${index}`, "jkm", row.reading_at, row.district),
    ),
  ];
}

export async function readDesk(
  db: Db,
  runId?: string,
  selected?: string,
  followed?: string,
  playbooks: Awaited<ReturnType<typeof listPlaybooks>> = [],
) {
  const at = clockAt();
  const active = activeRecordsByDistrict(db, at);
  const queue = openEscalations(db);
  const approval = latestApproval(db);
  const orders = decisionRows(
    db,
    active,
    [
      ...queue.map(({ order_id }) => order_id),
      ...(approval?.replanned_order_ids ?? []),
    ],
    followed,
  );
  const [entries, replay] = await Promise.all([readHours(), readLatest()]);
  const hours = entries.slice(-5);
  const hour = selectedHour(hours, selected);
  const historicalOrders =
    hour?.orders.flatMap(({ order_id }) => {
      const history = orderWithAudit(db, order_id);
      const order = history?.audit[0]?.order_before ?? history?.order;
      return order ? [order] : [];
    }) ?? [];
  const run = latestRun(db, runId);
  const bulletin = latestBulletin(db);
  const approvedPlaybook = playbooks.find(
    ({ id, enabled, meta }) =>
      enabled &&
      id === approval?.playbook_id &&
      bulletin?.records.some(({ type }) =>
        meta.disruption_types.includes(type),
      ),
  );
  const highest = db
    .prepare<[], { rowid: number }>(
      "SELECT coalesce(max(rowid), 0) AS rowid FROM audit_entries",
    )
    .get()!.rowid;
  const sources = [
    ...new Set(
      [...active.values()].flatMap((entries) =>
        entries.flatMap(({ evidence }) => (evidence ? [evidence.source] : [])),
      ),
    ),
  ];
  return {
    at,
    highest,
    orders,
    board: districtRows(active, orders),
    signals: readSignals(db, at),
    sources,
    queue,
    hours,
    historicalOrders,
    replay,
    bulletin,
    approval: approval
      ? {
          sourceId:
            bulletin && approvedPlaybook
              ? approvalSource(db, bulletin, approvedPlaybook)
              : null,
          orderIds: approval.replanned_order_ids,
        }
      : null,
    compile: run ? { run, events: eventsFor(db, run.id) } : null,
  };
}

export async function liveDesk(
  runId?: string,
  selected?: string,
  followed?: string,
): Promise<DeskSnapshot> {
  const db = openDb();
  try {
    const playbooks = await listPlaybooks();
    const snapshot = await readDesk(db, runId, selected, followed, playbooks);
    return { ...snapshot, playbooks };
  } finally {
    db.close();
  }
}

export function liveHeadlineData(db: Db, at = clockAt()) {
  const active = activeRecordsByDistrict(db, at);
  const orders = decisionRows(
    db,
    active,
    openEscalations(db).map(({ order_id }) => order_id),
  );
  return { board: districtRows(active, orders), orders };
}
