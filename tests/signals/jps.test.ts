import { readFileSync } from "node:fs";
import { load } from "cheerio";
import { expect, it } from "vitest";
import { parseJps } from "../../src/signals/jps";

it.each(["KEL", "SEL", "PRK"])("parses the %s recorded table", (code) => {
  const raw = readFileSync(
    `data/fixtures/jps/2026-11-17T0714/jps-${code}.html`,
    "utf8",
  );
  const $ = load(raw);
  const readings = parseJps(raw, code);
  expect(readings.length).toBeGreaterThan(0);
  expect(readings).toHaveLength(
    $("td[data-th='Station ID']")
      .toArray()
      .filter((cell) => $(cell).text().trim()).length,
  );
  const row = readings.find((reading) => reading.reading_at);
  expect(row?.district).toBeTruthy();
  expect(row?.reading_at).toMatch(/^2026-11-\d\dT.*Z$/);
  const local = $("td[data-th='Last Update']").first().text().trim();
  const match = /^(\d\d)\/(\d\d)\/(\d{4}) (\d\d:\d\d)/.exec(local);
  if (match)
    expect(readings[0].reading_at).toBe(
      new Date(
        `${match[3]}-${match[2]}-${match[1]}T${match[4]}:00+08:00`,
      ).toISOString(),
    );
});
