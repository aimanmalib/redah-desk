import { openDb, type Db } from "../db";
import { decideOrders } from "../engine/loop";
import { setNow } from "../lib/clock";
import type { HourEntry } from "../lib/types";
import { orderById } from "../orders/queries";
import { seedOrders } from "../orders/seed";
import { loadEnabledPlaybooks } from "../playbooks/registry";
import { highestByDistrict } from "../signals/derive";
import { replaceRecords } from "./database";
import { activeAt, districtKey, type Scenario } from "./scenario";

function summarizeDecisions(
  db: Db,
  decisions: Awaited<ReturnType<typeof decideOrders>>,
) {
  const totals: HourEntry["totals"] = {
    needs_action: 0,
    watch: 0,
    awaiting_buyer: 0,
    held: 0,
    redirected: 0,
    escalated: 0,
  };
  const counts = new Map<string, number>();
  const orders: HourEntry["orders"] = [];
  for (const { orderId, action, proposal } of decisions) {
    const order = orderById(db, orderId)!;
    if (!proposal.level) continue;
    orders.push({
      order_id: orderId,
      level: proposal.level,
      action,
      status: order.status,
    });
    if (proposal.level === "watch") totals.watch++;
    if (action === "deliver_as_normal") continue;
    totals.needs_action++;
    const key = districtKey(order.address);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    const { status } = order;
    if (
      status === "held" ||
      status === "awaiting_buyer" ||
      status === "redirected" ||
      status === "escalated"
    ) {
      totals[status]++;
    }
  }
  return { totals, orders, counts };
}

async function hourEntry(
  { at, records }: Scenario["timeline"][number],
  seed: number,
  bookTime: string,
  seedBook: typeof seedOrders,
  playbooks: Awaited<ReturnType<typeof loadEnabledPlaybooks>>,
): Promise<HourEntry> {
  const db = openDb(":memory:");
  try {
    setNow(bookTime);
    seedBook(db, seed);
    setNow(at);
    const active = activeAt(records, at);
    replaceRecords(db, active);
    const decisions = await decideOrders(db, null, { playbooks });
    const { totals, orders, counts } = summarizeDecisions(db, decisions);
    const districts = highestByDistrict(active).flatMap(
      ({ state, district, level, evidence }) =>
        state && district
          ? [
              {
                state,
                district,
                level,
                needs_action: counts.get(districtKey({ state, district })) ?? 0,
                evidence: evidence ?? null,
              },
            ]
          : [],
    );
    const sources = [
      ...new Set(
        active.flatMap(({ evidence }) => (evidence ? [evidence.source] : [])),
      ),
    ].sort();
    return { at, districts, totals, orders, sources };
  } finally {
    db.close();
  }
}

export async function buildHours(
  scenario: Scenario,
  bookTime: string,
  seedBook = seedOrders,
): Promise<HourEntry[]> {
  const playbooks = await loadEnabledPlaybooks();
  const entries: HourEntry[] = [];
  try {
    for (const hour of scenario.timeline) {
      if (Date.parse(hour.at) > Date.parse(bookTime)) break;
      const entry = await hourEntry(
        hour,
        scenario.seed,
        bookTime,
        seedBook,
        playbooks,
      );
      if (entry.totals.needs_action || entries.length) entries.push(entry);
    }
    return entries;
  } finally {
    setNow(null);
  }
}
