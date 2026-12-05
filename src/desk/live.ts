import clock from "../../config/clock.json";
import { eventsFor } from "../compiler/store";
import { latestApproval } from "../compiler/approvals";
import type { Db } from "../db";
import { historicalOrders, readBook } from "./book";
import {
  databaseCache,
  deskDb,
  deskPlaybooks,
  prepareDeskIndexes,
} from "./cache";
import { openEscalations } from "../engine/apply";
import { listPlaybooks } from "../engine/child";
import { mode, now } from "../lib/clock";
import type { DisruptionRecord, Signal } from "../lib/types";
import { affectedOrders } from "../orders/queries";
import { matchDistrict } from "../signals/districts";
import type { DeskSignal } from "./signals";
import { activeRecordsByDistrict, latestSignals } from "../signals/store";
import type { DeskSnapshot } from "./_fixtures";
import type { DeskOrder, District } from "./board";
import { selectedHour } from "./replay";
import {
  approvalSource,
  auditRevisions,
  latestBulletin,
  latestRun,
} from "./stored";
import { deskHours, deskReplaySummaries } from "./replay-files";

function clockAt() {
  return mode() === "recorded"
    ? clock.demo_now
    : now().toISOString().replace("Z", "+00:00");
}

export function decisionRows(
  db: Db,
  active: Map<string, DisruptionRecord[]>,
  queued: string[],
  followed?: string,
): DeskOrder[] {
  const book = readBook(db);
  const recordsFor = (ids: string[]) =>
    ids.flatMap((id) => book.records.get(id) ?? []);
  const relevant = new Set(
    affectedOrders(db, [...active.keys()]).map(({ id }) => id),
  );
  queued.forEach((id) => relevant.add(id));
  if (followed) relevant.add(followed);
  return book.proposals.flatMap(({ action, rowid, order_id, level }) => {
    if (!relevant.has(order_id) && action === "deliver_as_normal") return [];
    const order = book.orders.get(order_id);
    if (!order || ["delivered", "failed"].includes(order.status)) return [];
    const audit = book.history.get(order_id) ?? [];
    const messages = book.messages.get(order_id) ?? [];
    const { entry, statusEntry, changedRowid, replyCausedStatus } =
      auditRevisions(order, audit, messages);
    if (!entry) return [];
    const districtRecords =
      active.get(entry.order_before.address.district) ?? [];
    const records = recordsFor(entry.disruption_ids);
    const statusRecords =
      statusEntry && statusEntry.id !== entry.id
        ? recordsFor(statusEntry.disruption_ids)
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
        previousPromise:
          audit[0]?.order_before.promise_date ?? order.promise_date,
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
    state: DeskSignal["state"],
    district: DeskSignal["district"],
    stale = false,
  ): DeskSignal => ({
    id,
    source,
    fetched_at: at,
    reading_at,
    raw,
    state,
    district,
    stale,
  });
  return [
    ...readings.jps.flatMap((row, index) =>
      row.reading_at
        ? [
            signal(
              `jps-${index}`,
              "jps",
              row.reading_at,
              row.station_name,
              row.state,
              matchDistrict(row.state, row.district) ?? row.district,
              row.stale,
            ),
          ]
        : [],
    ),
    ...readings.met.map((row) =>
      signal(
        row.id,
        "met",
        row.reading_at,
        row.evidence?.title ?? "",
        row.state,
        row.district,
      ),
    ),
    ...readings.jkm.map((row, index) =>
      signal(
        `jkm-${index}`,
        "jkm",
        row.reading_at,
        row.district,
        row.state,
        row.district,
      ),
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
  const [entries, replay] = await Promise.all([
    deskHours(),
    deskReplaySummaries(),
  ]);
  const hours = entries.slice(-5);
  const hour = selectedHour(hours, selected);
  prepareDeskIndexes(db);
  const at = clockAt();
  const core =
    mode() === "recorded" && !followed
      ? recordedDeskCore(db)
      : deskCore(db, at, followed);
  const { approval, ...view } = core;
  const { bulletin } = view;
  const historical = hour
    ? historicalOrders(
        db,
        hour.orders.map(({ order_id }) => order_id),
      )
    : [];
  const compile = readCompiler(db, runId);
  const approvedPlaybook = playbooks.find(
    ({ id, enabled, meta }) =>
      enabled &&
      id === approval?.playbook_id &&
      bulletin?.records.some(({ type }) =>
        meta.disruption_types.includes(type),
      ),
  );
  return {
    ...view,
    at,
    hours,
    historicalOrders: historical,
    replay,
    playbooks,
    approval: approval
      ? {
          sourceId:
            bulletin && approvedPlaybook
              ? approvalSource(db, bulletin, approvedPlaybook)
              : null,
          orderIds: approval.replanned_order_ids,
        }
      : null,
    compile,
  };
}

function deskCore(db: Db, at: string, followed?: string) {
  const { queue, approval, bulletin, highest } = readDeskState(db);
  const active = activeRecordsByDistrict(db, at);
  const orders = decisionRows(
    db,
    active,
    [
      ...queue.map(({ order_id }) => order_id),
      ...(approval?.replanned_order_ids ?? []),
    ],
    followed,
  );
  const sources = [
    ...new Set(
      [...active.values()].flatMap((entries) =>
        entries.flatMap(({ evidence }) => (evidence ? [evidence.source] : [])),
      ),
    ),
  ];
  return {
    highest,
    orders,
    board: districtRows(active, orders),
    signals: mode() === "recorded" ? recordedSignals(db) : readSignals(db, at),
    sources,
    queue,
    bulletin,
    approval,
  };
}

const recordedDeskCore = databaseCache((db) => deskCore(db, clock.demo_now));
const recordedSignals = databaseCache((db) => readSignals(db, clock.demo_now));
const readDeskState = databaseCache((db) => {
  const highest = db
    .prepare<[], { rowid: number }>(
      "SELECT coalesce(max(rowid), 0) AS rowid FROM audit_entries",
    )
    .get()!.rowid;
  return {
    queue: openEscalations(db),
    approval: latestApproval(db),
    bulletin: latestBulletin(db),
    highest,
  };
});

const compilerReader = databaseCache((db) => {
  const runs = new Map<string | undefined, DeskSnapshot["compile"]>();
  return (id?: string) => {
    if (!runs.has(id)) {
      const run = latestRun(db, id);
      const value = run ? { run, events: eventsFor(db, run.id) } : null;
      if (value || id === undefined) runs.set(id, value);
      return value;
    }
    return runs.get(id)!;
  };
});

function readCompiler(db: Db, id?: string) {
  return compilerReader(db)(id);
}

export async function liveCompiler(id?: string) {
  const playbooks = await deskPlaybooks();
  return { playbooks, compile: readCompiler(deskDb(), id) };
}

export async function liveDesk(
  runId?: string,
  selected?: string,
  followed?: string,
): Promise<DeskSnapshot> {
  const playbooks = await deskPlaybooks();
  return readDesk(deskDb(), runId, selected, followed, playbooks);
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
