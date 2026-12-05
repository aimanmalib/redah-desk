import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Signals } from "../../components/desk/panels";
import { fixtureDesk } from "../../src/desk/_fixtures";
import type { DeskQuery } from "../../src/desk/board";

const snapshot = fixtureDesk();
const latest = Array.from({ length: 9 }, (_, index) => ({
  ...snapshot.signals[0],
  source: "jps" as const,
  state: "Selangor",
  id: `reading-${index}`,
  district: `District ${index}`,
  raw: `Station ${index}`,
  reading_at: `2026-11-17T15:0${index}:00+08:00`,
}));
const signals = [
  {
    ...latest[8],
    id: "old",
    raw: "Old station",
    reading_at: "2026-11-17T06:00:00Z",
  },
  ...latest,
  {
    ...latest[8],
    id: "other-source",
    source: "jkm" as const,
    raw: "Relief centre",
    reading_at: "2026-11-17T07:09:00Z",
  },
];

function render(query: DeskQuery = {}) {
  return renderToStaticMarkup(
    <Signals
      snapshot={{ ...snapshot, signals }}
      query={query}
      t={(key) => key}
    />,
  );
}

describe("latest signals", () => {
  it("names the district of each MET warning with the same title and time", () => {
    const warnings = ["Kerian", "Kampar", "Manjung"].map((district) => ({
      ...latest[0],
      id: district,
      district,
      source: "met" as const,
      raw: "Thunderstorms Warning",
    }));
    const html = renderToStaticMarkup(
      <Signals
        snapshot={{ ...snapshot, signals: warnings }}
        query={{}}
        t={(key) => key}
      />,
    );
    for (const { district } of warnings) {
      expect(html).toContain(`<p>${district} · Thunderstorms Warning</p>`);
    }
  });

  it("shows eight newest source-district readings and links to the next step", () => {
    const html = render({ status: "held" });
    expect(html.match(/<li>/g)).toHaveLength(8);
    expect(html.indexOf("Relief centre")).toBeLessThan(
      html.indexOf("Station 8"),
    );
    expect(html).not.toContain("Old station");
    expect(html).not.toContain("Station 1");
    expect(html).toContain("status=held&amp;signalsPage=2");
    expect(html).toMatch(/>ops\.table\.show_more<\/a>/);
  });

  it("retains the first page and hides the link when all unique readings are shown", () => {
    const html = render({ signalsPage: "2" });
    expect(html.match(/<li>/g)).toHaveLength(10);
    expect(html).toContain("Station 0");
    expect(html).not.toContain("Old station");
    expect(html).not.toContain("ops.table.show_more");
  });

  it("keeps the original signal rows in presenter frames", () => {
    const html = render({ embed: "1" });
    expect(html.match(/<li>/g)).toHaveLength(signals.length);
    expect(html.indexOf("Old station")).toBeLessThan(html.indexOf("Station 0"));
    expect(html).not.toContain("ops.table.show_more");
  });
});
