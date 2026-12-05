import clock from "../../config/clock.json";
import { eventsFor, getRun } from "../compiler/store";
import { latestApproval } from "../compiler/approvals";
import { openDb, type Db } from "../db";
import { openEscalations } from "../engine/apply";
import { latestProposals } from "../engine/audit";
import { listPlaybooks } from "../engine/child";
import { originalPromise } from "../engine/history";
import { mode, now } from "../lib/clock";
import type { DisruptionRecord, Signal } from "../lib/types";
import { affectedOrders, orderById, orderWithAudit } from "../orders/queries";
import { activeRecordsByDistrict, latestSignals } from "../signals/store";
import type { DeskSnapshot } from "./_fixtures";
import type { DeskOrder, District } from "./board";
import { selectedHour } from "./replay";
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
): DeskOrder[] {
  const proposals = latestProposals(db);
  const relevant = new Set(
    affectedOrders(db, [...active.keys()]).map(({ id }) => id),
  );
  queued.forEach((id) => relevant.add(id));
  return proposals.flatMap(({ action, rowid, order_id, level }) => {
    if (!relevant.has(order_id) && action === "deliver_as_normal") return [];
    const history = orderWithAudit(db, order_id);
    const entry = history?.audit.at(-1);
    if (
      !history ||
      !entry ||
      ["delivered", "failed"].includes(history.order.status)
    )
      return [];
    const { order } = history;
    const districtRecords = active.get(order.address.district) ?? [];
    const records = districtRecords.filter(({ id }) =>
      entry.disruption_ids.includes(id),
    );
    return [
      {
        order,
        action,
        rowid,
        changedOrder:
          order.status !== entry.order_before.status ||
          order.promise_date !== entry.order_before.promise_date ||
          order.address.line !== entry.order_before.address.line ||
          order.pickup_point_id !== entry.order_before.pickup_point_id,
        level: level ?? districtRecords[0]?.level ?? "watch",
        at: entry.at,
        proposal: entry.proposal,
        records,
        messages: [],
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

async function readDesk(db: Db, runId?: string, selected?: string) {
  const at = clockAt();
  const active = activeRecordsByDistrict(db, at);
  const queue = openEscalations(db);
  const orders = decisionRows(
    db,
    active,
    queue.map(({ order_id }) => order_id),
  );
  const [entries, replay] = await Promise.all([readHours(), readLatest()]);
  const hours = entries.slice(-5);
  const hour = selectedHour(hours, selected);
  const historicalOrders =
    hour?.orders.flatMap(({ order_id }) => {
      const order = orderById(db, order_id);
      return order ? [order] : [];
    }) ?? [];
  const approval = latestApproval(db);
  const run =
    runId || approval ? getRun(db, runId ?? approval!.run_id) : undefined;
  const sources = [
    ...new Set(
      [...active.values()].flatMap((entries) =>
        entries.flatMap(({ evidence }) => (evidence ? [evidence.source] : [])),
      ),
    ),
  ];
  return {
    at,
    orders,
    board: districtRows(active, orders),
    signals: readSignals(db, at),
    sources,
    queue,
    hours,
    historicalOrders,
    replay,
    bulletin: null,
    approval: approval
      ? { sourceId: "", orderIds: approval.replanned_order_ids }
      : null,
    compile: run ? { run, events: eventsFor(db, run.id) } : null,
  };
}

export async function liveDesk(
  runId?: string,
  selected?: string,
): Promise<DeskSnapshot> {
  const db = openDb();
  try {
    const [snapshot, playbooks] = await Promise.all([
      readDesk(db, runId, selected),
      listPlaybooks(),
    ]);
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
