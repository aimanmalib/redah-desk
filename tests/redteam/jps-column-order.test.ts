import { readFileSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import { load } from "cheerio";
import sources from "../../config/sources.json";
import thresholds from "../../config/thresholds.json";
import { openDb } from "../../src/db";
import { setNow } from "../../src/lib/clock";
import { parseJps, jpsUrl } from "../../src/signals/jps";
import { pollSignals } from "../../src/signals/poll";
import { activeRecordsByDistrict } from "../../src/signals/store";
import { at, order } from "../engine/fixtures";

const raw = readFileSync(
  "data/fixtures/jps/2026-11-17T0714/jps-SEL.html",
  "utf8",
);

function reordered() {
  const $ = load(raw);
  $("table tr").each((_, row) => {
    const cells = $(row).children();
    const district = cells.eq(3);
    if (cells.length >= 9) district.before(cells.eq(4));
  });
  return $.html();
}

afterEach(() => {
  setNow(null);
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("rejects reordered columns before interpreting the readings", () => {
  expect(() => parseJps(reordered(), "SEL")).toThrow(/schema changed/i);
});

it("logs the schema change and retains gauge danger at stale confidence", async () => {
  setNow(at);
  vi.stubEnv("REDAH_OFFLINE", "0");
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  let response = raw;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === jpsUrl("SEL")) return new Response(response);
      if (url === sources.jkm_pps_url)
        return new Response(
          readFileSync("data/fixtures/jkm-pps-2026-11-17.html", "utf8"),
        );
      if ([sources.met_forecast_url, sources.met_warning_url].includes(url))
        return new Response("[]");
      const state = new URL(url).searchParams.get("state");
      return new Response(
        readFileSync(
          `data/fixtures/jps/2026-11-17T0714/jps-${state}.html`,
          "utf8",
        ),
      );
    }),
  );
  const db = openDb(":memory:");
  try {
    await pollSignals(db);
    const gauge = (time: Date | string) =>
      activeRecordsByDistrict(db, time)
        .get(order.address.district)
        ?.find(({ evidence }) => evidence?.source === "jps");
    const original = gauge(at);
    expect(original).toMatchObject({ level: "danger" });
    response = reordered();
    const next = new Date(
      Date.parse(at) + sources.poll_interval_minutes * 60_000,
    );
    setNow(next);
    await pollSignals(db);
    expect(errors).toHaveBeenCalledWith(
      expect.stringMatching(/JPS.*schema changed/i),
    );
    expect(gauge(next)).toMatchObject({
      id: original?.id,
      level: "danger",
      confidence: thresholds.jps_stale_confidence,
    });
  } finally {
    db.close();
  }
});
