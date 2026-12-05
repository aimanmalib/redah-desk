import React from "react";
import { jsx } from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Ops } from "../../components/desk/ops";
import { LocaleProvider } from "../../components/locale-provider";
import { fixtureDesk } from "../../src/desk/_fixtures";
import {
  boardHeadline,
  changedOrders,
  deskReport,
  filterOrders,
  type DeskQuery,
} from "../../src/desk/board";
import { floorLanes } from "../../src/desk/floor";
import { getDictionary, type Locale } from "../../src/lib/i18n";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

function render(locale: Locale, query: DeskQuery = {}) {
  const dictionary = getDictionary(locale);
  const view = React.createElement(Ops, {
    snapshot: fixtureDesk(),
    locale,
    query,
    t: (key) => dictionary[key] ?? key,
  });
  return renderToStaticMarkup(
    jsx(LocaleProvider, { locale, dictionary, children: view }),
  );
}

describe("operations desk", () => {
  it.each(["en", "ms"] as const)(
    "prints the panels in the specified order in %s",
    (locale) => {
      const html = render(locale);
      const panels = [
        "<h1",
        'class="desk-lead"',
        'class="desk-hours"',
        'id="floor"',
        'id="latest-order"',
        'id="districts"',
        'id="district-map"',
        'id="escalations"',
        'id="signals"',
        'id="bulletin"',
        'id="playbooks"',
        'id="replay"',
        'id="orders"',
      ];
      const indices = panels.map((panel) => html.indexOf(panel));
      expect(indices).toEqual([...indices].sort((a, b) => a - b));
      expect(indices).not.toContain(-1);
      expect(html).toContain("/ops?status=held#orders");
      expect(html).toContain("/ops?district=Klang#orders");
    },
  );

  it("keeps the replay hour in the frame and leaves the note out", () => {
    const html = render("en", { embed: "1", at: "13:14" });
    expect(html).not.toContain('id="latest-order"');
    expect(html).not.toContain('class="desk-lead"');
    expect(html).toContain("viewing the replay");
    expect(html).toContain("embed=1&amp;at=13%3A14&amp;status=held#orders");
  });

  it("shows only the compiler when requested", () => {
    const html = render("en", { only: "compiler" });
    expect(html).toContain("Compile run");
    expect(html).not.toContain('id="floor"');
    expect(html).not.toContain('id="orders"');
  });

  it("uses the same counts for the headline, stage report and lanes", () => {
    const snapshot = fixtureDesk();
    const headline = boardHeadline(snapshot.board, snapshot.orders);
    const floor = floorLanes(snapshot.orders, snapshot.sources);
    expect(headline.key).toBe("ops.headline.one");
    expect(headline.orders).toBe(159);
    expect(headline.responses).toEqual(
      floor.lanes.map(({ ids }) => ids.length),
    );
    expect(deskReport(headline, snapshot.at)).toEqual({
      type: "redah:desk",
      at: snapshot.at,
      orders: 159,
      districts: 8,
    });
    expect(deskReport(headline, "2026-11-17T05:14:00.000Z").at).toBe(
      "2026-11-17T13:14:00+08:00",
    );
    expect(boardHeadline([], []).responses).toEqual([0, 0, 0, 0]);
  });

  it("filters by district and status and uses rowid to detect changes", () => {
    const { orders } = fixtureDesk();
    const filtered = filterOrders(orders, {
      district: "Klang",
      status: "held",
    });
    expect(filtered.length).toBeGreaterThan(0);
    expect(
      filtered.every(
        ({ order }) =>
          order.status === "held" && order.address.district === "Klang",
      ),
    ).toBe(true);
    expect(changedOrders(orders, 159).map(({ order }) => order.id)).toEqual([
      "RDH-30871",
    ]);
  });
});
