import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PackDocument } from "../../app/seller/[id]/pack/document";
import { openDb } from "../../src/db";
import { collectPack, packDocument, packMarkdown } from "../../src/desk/pack";
import { getDictionary } from "../../src/lib/i18n";

const start = "2026-11-17T12:00:00+08:00";
const decision = "2026-11-17T13:00:00+08:00";
const end = "2026-11-17T15:00:00+08:00";
const sourceUrl = "https://example.org/readings";
const address = JSON.stringify({ district: "Pasir Mas" });
const before = JSON.stringify({
  address: { district: "Pasir Mas" },
  promise_date: "2026-11-19",
});

function examplePack() {
  const db = openDb(":memory:");
  try {
    const order = db.prepare(`INSERT INTO orders VALUES
      (?, ?, 'buyer', 'Buyer', 'ms', '***', ?, 'hub', 'Parcel', 10,
       0, 'held', '2026-11-21', NULL, ?, NULL)`);
    const audit = db.prepare(`INSERT INTO audit_entries VALUES
      (?, ?, ?, ?, ?, 'flood', 1, '{}', '{}', 'hold_at_hub', 'agent', NULL, NULL)`);
    for (const [id, seller, at] of [
      ["order-1", "seller-1", start],
      ["order-2", "seller-1", decision],
      ["order-3", "seller-2", decision],
      ["order-4", "seller-1", "2026-11-16T13:00:00+08:00"],
    ]) {
      order.run(id, seller, address, start);
      audit.run(id, at, id, '["flood-1"]', before);
    }
    audit.run("second", decision, "order-1", '["flood-1","flood-2"]', before);
    order.run("order-5", "seller-1", address, start);
    audit.run("watch", decision, "order-5", '["flood-1"]', before);
    db.prepare(
      `UPDATE audit_entries SET action_taken = 'deliver_as_normal',
      proposal = '{"level":"watch"}' WHERE id = 'watch'`,
    ).run();
    audit.run(
      "later",
      "2026-11-18T13:00:00+08:00",
      "order-1",
      "[]",
      JSON.stringify({ promise_date: "2026-11-21" }),
    );
    db.prepare(
      "UPDATE orders SET promise_date = '2026-11-22' WHERE id = 'order-1'",
    ).run();

    db.prepare(
      `INSERT INTO signals (id, source, source_url, fetched_at, reading_at, raw)
      VALUES ('signal-1', 'jps', ?, ?, ?, '')`,
    ).run(sourceUrl, decision, start);
    for (const id of ["flood-1", "flood-2"]) {
      db.prepare(
        `INSERT INTO disruption_records
        (id, type, level, district, source_refs, confidence, starts_at, expires_at, summary_ms, summary_en, created_by)
        VALUES (?, 'flood', 'warning', 'Pasir Mas', '["signal-1"]', 1, ?, ?, 'Banjir', 'Flood', 'test')`,
      ).run(id, start, end);
    }
    db.prepare(
      `INSERT INTO messages (id, order_id, direction, locale, at, text)
      VALUES ('reply', 'order-1', 'in', 'ms', ?, 'Saya di sini | terima kasih'),
      ('old', 'order-1', 'in', 'ms', '2026-11-16T13:00:00+08:00', 'Old reply')`,
    ).run(end);
    return collectPack(db, "seller-1", { from: start, to: end });
  } finally {
    db.close();
  }
}

it("deduplicates orders and shared signals and scopes the evidence to the seller and period", () => {
  const pack = examplePack();
  expect(pack.orders.map(({ id }) => id)).toEqual(["order-1", "order-2"]);
  expect(pack.orders[0]).toMatchObject({
    action: "hold_at_hub",
    at: decision,
    before: "2026-11-19",
    after: "2026-11-21",
    signalIds: ["signal-1"],
  });
  expect(pack.signals).toMatchObject([
    { id: "signal-1", source_url: sourceUrl, reading_at: start },
  ]);
  expect(pack.messages.map(({ id }) => id)).toEqual(["reply"]);
});

it.each(["ms", "en"] as const)(
  "renders the same localized evidence in HTML and Markdown (%s)",
  (locale) => {
    const pack = examplePack();
    const document = packDocument(pack, locale);
    const dictionary = getDictionary(locale);
    const html = renderToStaticMarkup(
      createElement(PackDocument, { document }),
    );
    const markdown = packMarkdown(document);
    for (const key of [
      "title",
      "period",
      "orders",
      "signals",
      "reading_time",
      "messages",
      "generated",
    ]) {
      expect(html).toContain(dictionary[`pack.${key}`]);
      expect(markdown).toContain(dictionary[`pack.${key}`]);
    }
    for (const content of [html, markdown]) {
      expect(content.match(/https:\/\/example.org\/readings/g)).toHaveLength(1);
      expect(content).toContain("12:00");
      expect(content).toContain(dictionary["action.hold_at_hub"]);
      expect(content).not.toMatch(/2026-11-17T|signal-1|Old reply/);
    }
    expect(markdown).toContain("Saya di sini \\| terima kasih");
  },
);
