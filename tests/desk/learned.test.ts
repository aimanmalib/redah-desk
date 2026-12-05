import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { Compiler } from "../../components/desk/compiler";
import { createRun, eventsFor, getRun } from "../../src/compiler/store";
import { openDb } from "../../src/db";
import { getDictionary } from "../../src/lib/i18n";

const { translate } = vi.hoisted(() => ({ translate: vi.fn() }));
vi.mock("../../components/locale-provider", () => ({
  useLocale: () => ({ t: translate }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

it.each([
  [
    "en",
    "Learned",
    "Handles <strong>3</strong> kinds of disruption, up from <strong>2</strong>.",
  ],
  [
    "ms",
    "Dipelajari",
    "Kendali <strong>3</strong> jenis gangguan, naik daripada <strong>2</strong>.",
  ],
] as const)(
  "renders the localized learned roll line in %s",
  (locale, label, text) => {
    const dictionary = getDictionary(locale);
    translate.mockImplementation((key: string) => dictionary[key] ?? key);
    const db = openDb(":memory:");
    try {
      const run = createRun(db, "road_closure");
      run.log.add("learned", JSON.stringify({ before: 2, after: 3 }));
      run.finish([]);
      const html = renderToStaticMarkup(
        createElement(Compiler, {
          query: {},
          playbooks: [],
          initial: { run: getRun(db, run.id)!, events: eventsFor(db, run.id) },
        }),
      );
      expect(html).toContain(`<b>${label}</b><span>${text}</span>`);
    } finally {
      db.close();
    }
  },
);
