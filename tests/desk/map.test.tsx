import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { DistrictMap } from "../../components/desk/board";
import { fixtureDesk } from "../../src/desk/_fixtures";

it.each([{}, { embed: "1" }, { embed: "1", at: "13:14" }])(
  "places district labels in separate rows clear of the markers in %j",
  (query) => {
    const { board } = fixtureDesk();
    const html = renderToStaticMarkup(
      <DistrictMap board={board} query={query} t={(key) => key} />,
    );
    const labels = Array.from(
      html.matchAll(/<text x="([\d.]+)" y="([\d.]+)">/g),
      ([, x, y]) => ({ x: Number(x), y: Number(y) }),
    );
    const markerEdges = Array.from(
      html.matchAll(/<rect x="([\d.]+)" y="[^"]+" width="9"/g),
      ([, x]) => Number(x) + 9,
    );
    expect(labels.length).toBeGreaterThan(1);
    expect(labels).toHaveLength(html.match(/<a /g)?.length ?? 0);
    expect(html.match(/class="map-leader"/g)).toHaveLength(labels.length);
    expect(markerEdges.length).toBeGreaterThan(0);
    const rows = labels.map(({ y }) => y).sort((a, b) => a - b);
    for (const { x } of labels)
      expect(x).toBeGreaterThan(Math.max(...markerEdges));
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i] - rows[i - 1]).toBeGreaterThanOrEqual(16);
    }
  },
);
