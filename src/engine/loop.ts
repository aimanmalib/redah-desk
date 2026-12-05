import { createHash } from "node:crypto";
import en from "../../locales/en/engine.json";
import ms from "../../locales/ms/engine.json";
import type { Db } from "../db";
import { statement } from "./statements";
import { now } from "../lib/clock";
import type {
  DisruptionRecord,
  Order,
  Playbook,
  PlaybookContext,
  Proposal,
} from "../lib/types";
import { getPlaybook, loadEnabledPlaybooks } from "../playbooks/registry";
import { apply, storeMessage, type Messenger } from "./apply";
import { decisionContext } from "./context";
import {
  dayActions,
  holdEntry,
  holdOwner,
  isHeld,
  originalPromise,
  sameDecision,
} from "./history";
import { guard } from "./guard";
import { loadQueries, type EngineQueries } from "./queries";
import { highestLevel, levelRank, citedDisruptionType } from "./records";

export { latestProposals } from "./audit";
export { openEscalations } from "./apply";
export { listPlaybooks } from "./child";

interface Options {
  playbooks?: readonly Playbook[];
  messenger?: Messenger;
  queries?: EngineQueries;
}

function eligible(order: Order): boolean {
  return !["delivered", "failed", "escalated"].includes(order.status);
}

function release(
  order: Order,
  records: DisruptionRecord[],
  owner: ReturnType<typeof holdOwner>,
): Proposal {
  return {
    order_id: order.id,
    action: "deliver_as_normal",
    disruption_ids: records.map(({ id }) => id),
    reason_code: "release",
    reason_ms: ms.release,
    reason_en: en.release,
    needs_buyer_reply: false,
    playbook_id: owner?.playbook_id ?? "engine",
    playbook_version: owner?.playbook_version ?? 1,
  };
}

function propose(
  db: Db,
  order: Order,
  records: DisruptionRecord[],
  context: PlaybookContext,
  enabled: readonly Playbook[],
  releaseOnly: readonly Playbook[],
): Proposal | null {
  const ask = (book: Playbook) => {
    const proposal = book.propose(
      structuredClone(order),
      structuredClone(records),
      structuredClone(context),
    );
    return (
      proposal && {
        ...proposal,
        playbook_id: book.meta.id,
        playbook_version: book.meta.version,
      }
    );
  };
  if (
    isHeld(order) &&
    !records.some(({ level }) => level === "warning" || level === "danger")
  ) {
    const owner = holdOwner(db, order);
    const book = [...enabled, ...releaseOnly].find(
      ({ meta }) =>
        meta.id === owner?.playbook_id &&
        meta.version === owner?.playbook_version,
    );
    return (book && ask(book)) ?? release(order, records, owner);
  }
  const ranked = enabled
    .flatMap((book) => {
      const matching = records.filter(({ type }) =>
        book.meta.disruption_types.includes(type),
      );
      const level = highestLevel(matching);
      if (level === undefined) return [];
      const confidence = Math.max(
        ...matching
          .filter((record) => record.level === level)
          .map((record) => record.confidence),
      );
      return [{ book, rank: levelRank(level), confidence }];
    })
    .sort((a, b) => b.rank - a.rank || b.confidence - a.confidence);
  for (const { book } of ranked) {
    const proposal = ask(book);
    if (proposal) return proposal;
  }
  return null;
}

function inputHash(
  records: DisruptionRecord[],
  proposal: Proposal,
  replyId: string | null,
): string {
  const sorted = [...records].sort((a, b) => a.id.localeCompare(b.id));
  return createHash("sha256")
    .update(
      JSON.stringify([
        sorted,
        proposal.playbook_id,
        proposal.playbook_version,
        replyId,
      ]),
    )
    .digest("hex");
}

interface RunContext {
  time: Date;
  enabled: readonly Playbook[];
  releaseOnly: readonly Playbook[];
  queries: EngineQueries;
  messenger: Messenger;
  fromLoop: boolean;
}

function decide(
  db: Db,
  order: Order,
  records: DisruptionRecord[],
  run: RunContext,
) {
  if (!eligible(order)) return null;
  const episode = holdEntry(db, order);
  const before = episode ? (JSON.parse(episode.order_before) as Order) : order;
  const { context, replyId } = decisionContext(
    db,
    order,
    run.time,
    episode ? Date.parse(episode.at) : isHeld(order) ? -Infinity : Infinity,
  );
  const baseline = originalPromise(db, order);
  const policyContext = { ...context, original_promise_date: baseline };
  const draft = propose(
    db,
    order,
    records,
    policyContext,
    run.enabled,
    run.releaseOnly,
  );
  if (!draft) return null;
  const evidenceIds = [
    ...new Set([...draft.disruption_ids, ...records.map(({ id }) => id)]),
  ];
  const proposal = {
    ...draft,
    disruption_ids: evidenceIds,
    level: highestLevel(records),
  };
  const hash = inputHash(records, proposal, replyId);
  if (sameDecision(db, order, hash, proposal)) return null;
  const checked = guard(
    draft,
    order,
    records,
    context,
    dayActions(db, order.id, run.time),
    baseline,
  );
  const previousStatus = isHeld(before)
    ? order.dispatched_at
      ? "in_transit"
      : "open"
    : before.status;
  return apply(db, {
    order,
    previousStatus,
    proposal,
    disruptionType: citedDisruptionType(records, draft.disruption_ids),
    result: checked,
    context,
    inputHash: hash,
    fromLoop: run.fromLoop,
    messenger: run.messenger,
    updateOrder: run.queries.updateOrder,
  });
}

function districtRecords(
  order: Order,
  byDistrict: Map<string, DisruptionRecord[]>,
): DisruptionRecord[] {
  return (byDistrict.get(order.address.district) ?? []).filter(
    ({ state, district }) =>
      state === order.address.state && district === order.address.district,
  );
}

async function prepare(
  db: Db,
  options: Options,
  fromLoop: boolean,
): Promise<RunContext> {
  const [queries, enabled] = await Promise.all([
    options.queries ?? loadQueries(),
    options.playbooks ?? loadEnabledPlaybooks(),
  ]);
  const releaseOnly = options.playbooks
    ? []
    : await disabledHoldOwners(db, enabled);
  return {
    time: now(),
    enabled,
    releaseOnly,
    queries,
    messenger: options.messenger ?? storeMessage,
    fromLoop,
  };
}

async function disabledHoldOwners(
  db: Db,
  enabled: readonly Playbook[],
): Promise<Playbook[]> {
  const owners = statement(
    db,
    `
    SELECT DISTINCT playbook_id, playbook_version FROM audit_entries
    WHERE rowid IN (
      SELECT MAX(audit_entries.rowid) FROM audit_entries JOIN orders ON orders.id = audit_entries.order_id
      WHERE orders.status IN ('held', 'awaiting_buyer') AND action_taken = 'hold_at_hub'
      GROUP BY order_id
    )
  `,
  ).all() as NonNullable<ReturnType<typeof holdOwner>>[];
  const missing = owners.filter(
    (owner) =>
      !enabled.some(
        ({ meta }) =>
          meta.id === owner.playbook_id &&
          meta.version === owner.playbook_version,
      ),
  );
  const loaded = await Promise.allSettled(
    missing.map(async ({ playbook_id, playbook_version }) => {
      const book = await getPlaybook(playbook_id);
      return book.meta.version === playbook_version ? book : null;
    }),
  );
  return loaded.flatMap((item) =>
    item.status === "fulfilled" && item.value ? [item.value] : [],
  );
}

type Applied = ReturnType<typeof apply>;

export function summarize(decisions: Applied[]) {
  return {
    replanned: decisions.length,
    promiseMoved: decisions.filter(({ promiseMoved }) => promiseMoved).length,
    escalated: decisions.filter(({ action }) => action === "escalate").length,
  };
}

export async function decideOrders(
  db: Db,
  ids: readonly string[] | null,
  options: Options = {},
): Promise<Applied[]> {
  const run = await prepare(db, options, ids === null);
  return db
    .transaction(() => {
      const { queries, time } = run;
      const records = queries.activeRecordsByDistrict(db, time);
      const candidates = ids
        ? [...new Set(ids)].flatMap((id) => queries.orderById(db, id) ?? [])
        : loopOrders(db, records, queries);
      const decisions: Applied[] = [];
      for (const order of candidates) {
        const result = decide(db, order, districtRecords(order, records), run);
        if (result) decisions.push(result);
      }
      return decisions;
    })
    .immediate();
}

function loopOrders(
  db: Db,
  records: Map<string, DisruptionRecord[]>,
  queries: EngineQueries,
): Order[] {
  const affected = records.size
    ? queries.affectedOrders(db, [...records.keys()])
    : [];
  const held = statement(
    db,
    "SELECT id FROM orders WHERE status IN ('held', 'awaiting_buyer')",
  ).all() as { id: string }[];
  const orders = new Map(affected.map((order) => [order.id, order]));
  for (const { id } of held) {
    if (orders.has(id)) continue;
    const order = queries.orderById(db, id);
    if (order) orders.set(id, order);
  }
  return [...orders.values()];
}

export async function runLoop(db: Db, options: Options = {}) {
  return summarize(await decideOrders(db, null, options));
}

export async function decideOrder(
  db: Db,
  orderId: string,
  options: Options = {},
) {
  return (await decideOrders(db, [orderId], options))[0] ?? null;
}
