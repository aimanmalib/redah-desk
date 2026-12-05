import { readFileSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import clock from "../../config/clock.json";
import sources from "../../config/sources.json";
import { openDb } from "../../src/db";
import { setNow } from "../../src/lib/clock";
import { jpsUrl } from "../../src/signals/jps";
import { pollSignals } from "../../src/signals/poll";
import {
  activeRecordsByDistrict,
  latestSignals,
} from "../../src/signals/store";

const fixtureHour = "2026-11-17T0714";
const fixtureTime = "2026-11-17T07:30:00Z";
const fixture = (name: string) => readFileSync(`data/fixtures/${name}`, "utf8");

afterEach(() => {
  setNow(null);
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("reads recorded sources offline, preserves raw warnings, and repeats without adding records", async () => {
  vi.stubEnv("REDAH_OFFLINE", "1");
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  setNow(fixtureTime);
  const db = openDb(":memory:");
  try {
    expect(await pollSignals(db)).toBeGreaterThan(0);
    expect(await pollSignals(db)).toBe(0);
    expect(fetch).not.toHaveBeenCalled();
    expect(
      db.prepare("SELECT raw FROM signals WHERE source = 'met'").get(),
    ).toEqual({
      raw: fixture("met-warning.json"),
    });
    const panel = latestSignals(db, fixtureTime);
    expect(panel.jps.some((row) => row.district === "Klang")).toBe(true);
    expect(
      panel.met.every(
        (row) => row.reading_at && row.starts_at < row.expires_at,
      ),
    ).toBe(true);
    expect(panel.jkm).toHaveLength(8);
  } finally {
    db.close();
  }
});

it("uses relief-centre warnings and gauge danger for the recorded reset", async () => {
  vi.stubEnv("REDAH_OFFLINE", "1");
  const db = openDb(":memory:");
  try {
    await pollSignals(db);
    const districts = [...activeRecordsByDistrict(db, clock.demo_now)];
    const floodsAt = (level: "warning" | "danger") =>
      districts
        .filter(
          ([, records]) =>
            records.find((r) => r.type === "flood")?.level === level,
        )
        .map(([district]) => district)
        .sort();
    expect(floodsAt("danger")).toEqual(["Kerian", "Klang"]);
    expect(floodsAt("warning")).toEqual([
      "Hilir Perak",
      "Kampar",
      "Kuala Selangor",
      "Larut Matang dan Selama",
      "Manjung",
    ]);
    expect(latestSignals(db, clock.demo_now).jps).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          district: "Sibu",
          station_name: "Nanga Lemai B",
        }),
      ]),
    );
  } finally {
    db.close();
  }
});

it("throttles live requests and falls back to stale gauges after a refresh error", async () => {
  vi.stubEnv("REDAH_OFFLINE", "0");
  setNow(fixtureTime);
  vi.spyOn(console, "error").mockImplementation(() => {});
  let failed = false;
  const fetch = vi.fn(async (url: string, options: RequestInit) => {
    if (new Headers(options.headers).get("user-agent") !== sources.user_agent)
      throw new Error("Missing source user agent");
    if (url === sources.met_forecast_url) return new Response("[]");
    if (url === sources.met_warning_url)
      return new Response(fixture("met-warning.json"));
    if (url === sources.jkm_pps_url)
      return new Response(fixture("jkm-pps-2026-11-17.html"));
    if (failed && url === jpsUrl("SEL"))
      return new Response("", { status: 503 });
    const state = new URL(url).searchParams.get("state");
    return new Response(fixture(`jps/${fixtureHour}/jps-${state}.html`));
  });
  vi.stubGlobal("fetch", fetch);
  const db = openDb(":memory:");
  try {
    await Promise.all([pollSignals(db), pollSignals(db)]);
    expect(activeRecordsByDistrict(db, fixtureTime).get("Sibu")).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "flood", level: "warning" }),
      ]),
    );
    expect(fetch).toHaveBeenCalledTimes(sources.state_codes.length + 3);
    for (const [, options] of fetch.mock.calls) {
      expect(options.headers).toEqual({ "user-agent": sources.user_agent });
    }
    failed = true;
    const next = new Date(
      Date.parse(fixtureTime) + sources.poll_interval_minutes * 60_000,
    );
    setNow(next);
    expect(await pollSignals(db)).toBe(0);
    expect(fetch).toHaveBeenCalledTimes(2 * (sources.state_codes.length + 3));
    const gauges = activeRecordsByDistrict(db, next)
      .get("Klang")
      ?.find((row) => row.evidence?.source === "jps");
    expect(gauges).toMatchObject({ level: "danger", confidence: 0.3 });
    expect(
      latestSignals(db, next).jps.find((row) => row.district === "Klang")
        ?.stale,
    ).toBe(true);
  } finally {
    db.close();
  }
});
