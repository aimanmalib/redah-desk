import { openDb, type Db } from "../db";
import { now } from "../lib/clock";
import { getDictionary, type Locale } from "../lib/i18n";
import type { Signal } from "../lib/types";
import { orderWithAudit } from "../orders/queries";
import { clockTime, deskDate } from "./format";
import { orderMessages, recordsById } from "./stored";
import { messageText } from "./thread";

type Period = { from?: string; to?: string };

export function parsePackPeriod(query: Period): Period | null {
  for (const value of [query.from, query.to]) {
    if (value === undefined) continue;
    if (
      typeof value !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/.test(
        value,
      ) ||
      !Number.isFinite(Date.parse(value))
    )
      return null;
  }
  if (
    query.from &&
    Date.parse(query.from) > Date.parse(query.to ?? now().toISOString())
  )
    return null;
  return query;
}

function within(at: string, { from, to }: Required<Period>) {
  const timestamp = Date.parse(at);
  return timestamp >= Date.parse(from) && timestamp <= Date.parse(to);
}

function collectOrders(db: Db, sellerId: string, period: Required<Period>) {
  const candidates = db
    .prepare<[string], { id: string }>(
      `SELECT id FROM orders WHERE seller_id = ?
     AND EXISTS (SELECT 1 FROM audit_entries WHERE order_id = orders.id)
     ORDER BY id`,
    )
    .all(sellerId);

  return candidates.flatMap(({ id }) => {
    const history = orderWithAudit(db, id);
    if (!history) return [];
    const { order, audit } = history;
    const entries = audit.filter(({ at }) => within(at, period));
    const first = entries.find(
      ({ disruption_ids, action_taken, proposal }) =>
        disruption_ids.length &&
        (action_taken !== "deliver_as_normal" || proposal.level !== "watch"),
    );
    const last = entries.at(-1);
    if (!first || !last) return [];

    // The next audit snapshot preserves the promise after this period's last decision.
    const after = audit[audit.indexOf(last) + 1]?.order_before ?? order;
    return [
      {
        id,
        district: first.order_before.address.district,
        before: first.order_before.promise_date,
        after: after.promise_date,
        action: last.action_taken,
        at: last.at,
        firstAt: first.at,
        recordIds: [
          ...new Set(
            entries
              .slice(entries.indexOf(first))
              .flatMap(({ disruption_ids }) => disruption_ids),
          ),
        ],
      },
    ];
  });
}

export function collectPack(db: Db, sellerId: string, period: Period = {}) {
  const generated = now().toISOString();
  const to = period.to ?? generated;
  const orders = collectOrders(db, sellerId, {
    from: period.from ?? "0000-01-01T00:00:00Z",
    to,
  });
  const from =
    period.from ??
    orders.reduce(
      (earliest, { firstAt }) =>
        Date.parse(firstAt) < Date.parse(earliest) ? firstAt : earliest,
      to,
    );
  const records = recordsById(db, [
    ...new Set(orders.flatMap(({ recordIds }) => recordIds)),
  ]);
  const byId = new Map(records.map((record) => [record.id, record]));
  const signals = db
    .prepare<[string], Signal>(
      "SELECT id, source, source_url, reading_at, fetched_at FROM signals WHERE id IN (SELECT value FROM json_each(?)) ORDER BY id",
    )
    .all(JSON.stringify(records.flatMap(({ source_refs }) => source_refs)));
  const readings = new Map<string, Set<string>>();
  for (const { source_refs, evidence } of records) {
    if (!evidence?.reading_at) continue;
    for (const id of source_refs) {
      const times = readings.get(id) ?? new Set<string>();
      times.add(evidence.reading_at);
      readings.set(id, times);
    }
  }

  return {
    sellerId,
    from,
    to,
    generated,
    records,
    orders: orders.map((order) => ({
      ...order,
      signalIds: [
        ...new Set(
          order.recordIds.flatMap((id) => byId.get(id)?.source_refs ?? []),
        ),
      ],
    })),
    signals: signals.map((signal) => ({
      ...signal,
      readings: [
        ...(readings.get(signal.id) ?? [
          signal.reading_at ?? signal.fetched_at,
        ]),
      ].sort((a, b) => Date.parse(a) - Date.parse(b)),
    })),
    messages: orders
      .flatMap(({ id }) => orderMessages(db, id))
      .filter(({ at }) => within(at, { from, to }))
      .sort((a, b) => Date.parse(a.at) - Date.parse(b.at)),
  };
}

export function loadPack(sellerId: string, period: Period) {
  const db = openDb();
  try {
    return db.transaction(() => collectPack(db, sellerId, period))();
  } finally {
    db.close();
  }
}

function section(
  t: (key: string) => string,
  key: string,
  columns: string[],
  rows: string[][],
) {
  return {
    title: t(`pack.${key}`),
    columns: columns.map((column) => t(`pack.${column}`)),
    rows,
    empty: t(`pack.empty_${key}`),
  };
}

const orderColumns = [
  "order",
  "district",
  "before",
  "after",
  "action",
  "action_time",
  "reference",
];

export function packDocument(
  pack: ReturnType<typeof collectPack>,
  locale: Locale,
) {
  const dictionary = getDictionary(locale);
  const t = (key: string) => dictionary[key] ?? key;
  const date = (at: string) => deskDate(at, locale, true);
  const time = (at: string) => `${date(at)} ${clockTime(at)}`;
  const refs = new Map(
    pack.signals.map(({ id }, index) => [id, `${index + 1}`]),
  );
  const orderRows = pack.orders.map((order) => [
    order.id,
    order.district,
    date(order.before),
    date(order.after),
    t(`action.${order.action}`),
    time(order.at),
    order.signalIds
      .map((id) => refs.get(id))
      .filter(Boolean)
      .join(", ") || t("pack.no_reference"),
  ]);
  return {
    locale,
    title: t("pack.title"),
    seller: [t("pack.seller"), pack.sellerId],
    period: [t("pack.period"), `${time(pack.from)} – ${time(pack.to)}`],
    generated: `${t("pack.generated")} ${time(pack.generated)}`,
    sections: [
      section(t, "orders", orderColumns, orderRows),
      section(
        t,
        "signals",
        ["reference", "source", "source_url", "reading_time"],
        pack.signals.map((signal) => [
          refs.get(signal.id) ?? "",
          t(`pack.source_${signal.source}`),
          signal.source_url ?? t("pack.no_url"),
          signal.readings.map(time).join("; "),
        ]),
      ),
      section(
        t,
        "messages",
        ["order", "message_time", "direction", "message"],
        pack.messages.map((message) => [
          message.order_id,
          time(message.at),
          t(`pack.direction_${message.direction}`),
          messageText(message) || t("pack.no_message_text"),
        ]),
      ),
    ],
  };
}

export function packMarkdown(document: ReturnType<typeof packDocument>) {
  const escape = (value: string) =>
    value
      .replace(
        /[&<>]/g,
        (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[char] ?? char,
      )
      .replace(/[\\|`*_~[\]]/g, "\\$&")
      .replace(/\r?\n|\r/g, "<br>");
  const row = (cells: string[]) => `| ${cells.map(escape).join(" | ")} |`;
  const sections = document.sections.map(({ title, columns, rows, empty }) =>
    [
      `## ${escape(title)}`,
      "",
      ...(rows.length
        ? [row(columns), row(columns.map(() => "---")), ...rows.map(row)]
        : [escape(empty)]),
    ].join("\n"),
  );
  return [
    `# ${escape(document.title)}`,
    ...[document.seller, document.period].map(
      ([label, value]) => `**${escape(label)}** · ${escape(value)}`,
    ),
    ...sections,
    escape(document.generated),
    "",
  ].join("\n\n");
}
