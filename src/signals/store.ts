import type { Db } from "../db";
import type { DisruptionRecord, Signal } from "../lib/types";
import { compareLevels } from "./derive";
import { matchDistrict } from "./districts";
import { parseJkm } from "./jkm";
import { parseJps } from "./jps";

export function saveSignal(db: Db, signal: Signal): void {
  db.prepare(
    `
    INSERT INTO signals (id, source, source_url, state, fetched_at, reading_at, raw, stale)
    VALUES (@id, @source, @source_url, @state, @fetched_at, @reading_at, @raw, @stale)
    ON CONFLICT(id) DO UPDATE SET fetched_at = excluded.fetched_at, stale = excluded.stale
    WHERE julianday(excluded.fetched_at) >= julianday(signals.fetched_at)
  `,
  ).run({
    source_url: null,
    state: null,
    reading_at: null,
    ...signal,
    stale: Number(Boolean(signal.stale)),
  });
}

export function upsertRecords(db: Db, records: DisruptionRecord[]): number {
  const insert = db.prepare(`
    INSERT OR IGNORE INTO disruption_records (
      id, type, level, state, district, source_refs, confidence, starts_at, expires_at,
      summary_ms, summary_en, created_by, status, quote, review_reason, evidence, confirmed_by
    ) VALUES (
      @id, @type, @level, @state, @district, @source_refs, @confidence, @starts_at, @expires_at,
      @summary_ms, @summary_en, @created_by, @status, @quote, @review_reason, @evidence, @confirmed_by
    )
  `);
  const refresh = db.prepare(`
    UPDATE disruption_records SET confidence = @confidence, status = @status,
      source_refs = @source_refs, starts_at = @starts_at, expires_at = @expires_at, evidence = @evidence
    WHERE id = @id AND created_by IN ('jps-rule', 'met-rule', 'jkm-rule') AND confirmed_by IS NULL
  `);
  return db.transaction(() => {
    let created = 0;
    for (const record of records) {
      const row = {
        status: "active",
        quote: null,
        review_reason: null,
        confirmed_by: null,
        ...record,
        source_refs: JSON.stringify(record.source_refs),
        evidence: record.evidence ? JSON.stringify(record.evidence) : null,
      };
      const { changes } = insert.run(row);
      created += changes;
      if (!changes) refresh.run(row);
    }
    return created;
  })();
}

export function expireRecords(db: Db, now: Date | string): number {
  return db
    .prepare(
      `
    UPDATE disruption_records SET status = 'expired'
    WHERE status = 'active' AND julianday(expires_at) <= julianday(?)
  `,
    )
    .run(new Date(now).toISOString()).changes;
}

type RecordRow = Omit<DisruptionRecord, "source_refs" | "evidence"> & {
  source_refs: string;
  evidence: string | null;
};

function readActive(db: Db, at: Date | string): DisruptionRecord[] {
  const time = new Date(at).toISOString();
  const rows = db
    .prepare(
      `
    SELECT * FROM disruption_records WHERE status = 'active' AND district IS NOT NULL
    AND julianday(starts_at) <= julianday(?) AND julianday(expires_at) > julianday(?)
    ORDER BY id
  `,
    )
    .all(time, time) as RecordRow[];
  return rows.map((row) => ({
    ...row,
    source_refs: JSON.parse(row.source_refs),
    evidence: row.evidence ? JSON.parse(row.evidence) : null,
  }));
}

export function activeRecordsByDistrict(
  db: Db,
  now: Date | string,
): Map<string, DisruptionRecord[]> {
  const result = new Map<string, DisruptionRecord[]>();
  for (const record of readActive(db, now)) {
    const district = record.district!;
    const records = result.get(district) ?? [];
    records.push(record);
    result.set(district, records);
  }
  for (const records of result.values())
    records.sort((a, b) => compareLevels(b.level, a.level));
  return result;
}

export function confirmRecord(
  db: Db,
  recordId: string,
  actor: string,
): boolean {
  const row = db
    .prepare(
      "SELECT state, district FROM disruption_records WHERE id = ? AND status = 'needs_review'",
    )
    .get(recordId) as Pick<DisruptionRecord, "state" | "district"> | undefined;
  if (!row?.state || !row.district || !matchDistrict(row.state, row.district))
    return false;
  return (
    db
      .prepare(
        `
    UPDATE disruption_records SET status = 'active', confirmed_by = ?
    WHERE id = ? AND status = 'needs_review'
  `,
      )
      .run(actor, recordId).changes > 0
  );
}

export function latestSignals(db: Db, now: Date | string) {
  const time = new Date(now).toISOString();
  const snapshots = db
    .prepare(
      `
    SELECT * FROM (
      SELECT *, row_number() OVER (
        PARTITION BY source, state ORDER BY julianday(fetched_at) DESC, rowid DESC
      ) AS rank
      FROM signals WHERE raw <> '' AND source IN ('jps', 'jkm') AND julianday(fetched_at) <= julianday(?)
    ) WHERE rank = 1
  `,
    )
    .all(time) as Signal[];
  return {
    jps: snapshots
      .filter((signal) => signal.source === "jps")
      .flatMap((signal) =>
        parseJps(signal.raw, signal.state ?? "")
          .filter(
            (row) =>
              row.reading_at &&
              row.reading_at <= time &&
              row.level !== null &&
              row.alert !== null &&
              row.level >= row.alert,
          )
          .map((row) => ({ ...row, stale: Boolean(signal.stale) })),
      ),
    met: readActive(db, time).flatMap((record) =>
      record.evidence?.source === "met"
        ? [{ ...record, reading_at: record.evidence.reading_at }]
        : [],
    ),
    jkm: snapshots
      .filter((signal) => signal.source === "jkm")
      .flatMap((signal) =>
        parseJkm(signal.raw)
          .rows.filter((row) => row.reading_at <= time)
          .map((row) => ({
            ...row,
            state: row.state.toUpperCase(),
            district:
              matchDistrict(row.state, row.district, "jkm") ?? row.district,
          })),
      ),
  };
}
