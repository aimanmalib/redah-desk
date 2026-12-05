import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { Seller } from "../../components/desk/seller";
import { fixtureDesk } from "../../src/desk/_fixtures";
import { getDictionary } from "../../src/lib/i18n";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

it.each(["en", "ms"] as const)(
  "shows seller evidence and the pack link in %s",
  (locale) => {
    const dictionary = getDictionary(locale);
    const html = renderToStaticMarkup(
      React.createElement(Seller, {
        snapshot: fixtureDesk(),
        id: "demo",
        locale,
        t: (key: string) => dictionary[key] ?? key,
        framed: true,
        followed: "RDH-30871",
      }),
    );
    expect(html).toContain(dictionary["seller.cited"]);
    expect(html).toContain("/seller/demo/pack?embed=1");
    expect(html).toContain('data-followed="true"');
    expect(html).toContain("<del");
    expect(html).not.toMatch(/\d{4}-\d{2}-\d{2}T|pp-/);
  },
);

it.each(["en", "ms"] as const)(
  "previews whole order rows and cites a shared warning once in %s",
  (locale) => {
    const snapshot = fixtureDesk();
    const rows = snapshot.orders.filter(
      ({ order }) => order.seller_id === "demo",
    );
    const dictionary = getDictionary(locale);
    const props = {
      snapshot: {
        ...snapshot,
        orders: rows.map((row, index) => ({
          ...row,
          records: [
            ...row.records,
            {
              ...row.records[0],
              id: `warning-${index}`,
              source_refs: ["shared-warning"],
              evidence: {
                source: "met" as const,
                reading_at: snapshot.at,
                title: "Thunderstorms Warning",
              },
            },
          ],
        })),
      },
      id: "demo",
      locale,
      t: (key: string) => dictionary[key] ?? key,
      followed: rows.at(-1)?.order.id,
    };

    const framed = renderToStaticMarkup(
      React.createElement(Seller, { ...props, framed: true }),
    );
    const full = renderToStaticMarkup(
      React.createElement(Seller, { ...props, framed: false }),
    );
    expect(framed.match(/data-followed=/g)).toHaveLength(2);
    expect(framed).toContain('data-followed="true"');
    expect(framed).toContain(
      dictionary["seller.more_orders"].replace(
        "{count}",
        String(rows.length - 2),
      ),
    );
    expect(full.match(/data-followed=/g)).toHaveLength(rows.length);
    for (const html of [framed, full]) {
      expect(html.match(/Thunderstorms Warning/g)).toHaveLength(1);
    }
  },
);
