import type { Db } from "../db";
import type {
  DisruptionRecord,
  Order,
  ReplayPolicy,
  ReplaySummary,
} from "../lib/types";
import { districtKey, type District } from "./scenario";

export function signalCoverage(
  labels: District[] | null,
  records: DisruptionRecord[],
): ReplaySummary["coverage"] {
  if (!labels) return null;
  const labelled = new Set(labels.map(districtKey));
  const hits = {
    jps: new Set<string>(),
    met: new Set<string>(),
    jkm: new Set<string>(),
  };
  for (const { state, district, evidence } of records) {
    if (!state || !district || !evidence || evidence.source === "bulletin")
      continue;
    const key = districtKey({ state, district });
    if (labelled.has(key)) hits[evidence.source].add(key);
  }
  return {
    labelled: labelled.size,
    gauges: hits.jps.size,
    warnings: hits.met.size,
    relief_centres: hits.jkm.size,
  };
}

export function touchedOrders(
  book: Order[],
  records: DisruptionRecord[],
): Order[] {
  const districts = new Set(
    records.flatMap(({ state, district }) =>
      state && district ? [districtKey({ state, district })] : [],
    ),
  );
  return book.filter(({ address }) => districts.has(districtKey(address)));
}

export const policies = ["agent", "deliver_anyway", "hold_all"] as const;

export function compareSummaries<
  Summary extends Omit<
    ReplaySummary,
    "avoided_vs_deliver_anyway" | "avoided_vs_hold_all"
  >,
>(results: Summary[]) {
  const deliver = results.find(({ policy }) => policy === "deliver_anyway")!;
  const hold = results.find(({ policy }) => policy === "hold_all")!;
  return results.map((result) => ({
    ...result,
    avoided_vs_deliver_anyway: deliver.failed_attempts - result.failed_attempts,
    avoided_vs_hold_all: hold.failed_attempts - result.failed_attempts,
  }));
}

function count(db: Db, query: string): number {
  return db.prepare(query).pluck().get() as number;
}

export interface Attempts {
  failed: number;
  delivered: number;
  heldAtEnd: number;
  late: number;
  daysLate: number;
}

export function summarizePolicy(
  db: Db,
  policy: ReplayPolicy,
  book: Order[],
  touched: Order[],
  attempts: Attempts,
  coverage: ReplaySummary["coverage"],
) {
  const escalated = db
    .prepare<[], string>("SELECT id FROM orders WHERE status = 'escalated'")
    .pluck()
    .all();
  const escalatedIds = new Set(escalated);
  const unassisted = touched.filter(({ id }) => !escalatedIds.has(id)).length;
  const replies = count(
    db,
    "SELECT COUNT(*) FROM messages WHERE direction = 'in'",
  );
  return {
    policy,
    failed_attempts: attempts.failed,
    delivered: attempts.delivered,
    held_at_end: attempts.heldAtEnd,
    resolved_without_human_share: touched.length
      ? unassisted / touched.length
      : 0,
    escalations: escalated.length,
    messages_sent: count(
      db,
      "SELECT COUNT(*) FROM messages WHERE direction = 'out'",
    ),
    replies_handled: replies,
    late_orders: attempts.late,
    avg_days_late: attempts.late ? attempts.daysLate / attempts.late : 0,
    model_calls: replies,
    cost_per_10k_orders: 0,
    touched_share: book.length ? touched.length / book.length : 0,
    coverage,
  };
}
