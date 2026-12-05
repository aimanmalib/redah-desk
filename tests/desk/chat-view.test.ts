import React from "react";
import { jsx } from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { Chat } from "../../components/desk/chat";
import { LocaleProvider } from "../../components/locale-provider";
import { fixtureOrder } from "../../src/desk/_fixtures";
import { getDictionary } from "../../src/lib/i18n";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

it.each(["en", "ms"] as const)(
  "renders the buyer thread and localized form in %s",
  (locale) => {
    const dictionary = getDictionary(locale);
    const view = React.createElement(Chat, {
      row: fixtureOrder("RDH-30871"),
      t: (key) => dictionary[key] ?? key,
    });
    const html = renderToStaticMarkup(
      jsx(LocaleProvider, { locale, dictionary, children: view }),
    );
    expect(html).toContain(dictionary["chat.title"]);
    expect(html).toContain(dictionary["chat.placeholder"]);
    expect(html).toContain("noValidate");
    expect(html).toContain("Saya di PPS Kuala Selangor.");
    expect(html).not.toMatch(/\d{4}-\d{2}-\d{2}T|\{order_id\}/);
  },
);
