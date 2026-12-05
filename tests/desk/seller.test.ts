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
