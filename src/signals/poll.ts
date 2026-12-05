import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import clock from "../../config/clock.json";
import sources from "../../config/sources.json";
import type { Db } from "../db";
import { mode, now } from "../lib/clock";
import type { DisruptionRecord, Signal } from "../lib/types";
import { deriveJps, deriveMet } from "./derive";
import { deriveJkm, fetchJkm, parseJkm } from "./jkm";
import { fetchJps, jpsUrl, parseJps } from "./jps";
import { fetchMetForecast, fetchMetWarnings, parseMet } from "./met";
import { signalId } from "./source";
import { expireRecords, saveSignal, upsertRecords } from "./store";

interface Feed {
  source: "jps" | "met" | "jkm";
  url: string;
  state?: string;
  fixture?: string;
  fetch: () => Promise<string>;
  parse: (signal: Signal, at: Date) => DisruptionRecord[];
}

const fixtureRoot = join(process.cwd(), "data", "fixtures");
const jpsRoot = join(fixtureRoot, "jps");

async function recordedHour(at: Date): Promise<string> {
  const entries = await readdir(jpsRoot, { withFileTypes: true });
  const hour = entries
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => name)
    .filter((name) => /^\d{4}-\d{2}-\d{2}T\d{4}$/.test(name))
    .sort()
    .reverse()
    .find(
      (name) =>
        Date.parse(`${name.slice(0, -2)}:${name.slice(-2)}:00Z`) <=
        at.getTime(),
    );
  if (!hour) throw new Error("No recorded JPS hour at or before the clock");
  return hour;
}

function feeds(hour?: string): Feed[] {
  return [
    ...sources.state_codes.map((code): Feed => ({
      source: "jps",
      url: jpsUrl(code),
      state: code,
      fixture: hour ? join(jpsRoot, hour, `jps-${code}.html`) : undefined,
      fetch: () => fetchJps(code),
      parse: (signal, at) => {
        const readings = parseJps(signal.raw, code);
        signal.reading_at =
          readings
            .map((row) => row.reading_at ?? "")
            .filter(Boolean)
            .sort()
            .at(-1) ?? null;
        const records = deriveJps(readings, signal.id, at, signal.stale);
        // Check 43 uses relief centres for the recorded reset's warning lane.
        return hour && at.getTime() === Date.parse(clock.demo_now)
          ? records.filter(({ level }) => level !== "warning")
          : records;
      },
    })),
    {
      source: "met",
      url: sources.met_warning_url,
      fixture: join(fixtureRoot, "met-warning.json"),
      fetch: fetchMetWarnings,
      parse: (signal) => deriveMet(parseMet(signal.raw), signal.id),
    },
    {
      source: "jkm",
      url: sources.jkm_pps_url,
      fixture: join(fixtureRoot, "jkm-pps-2026-11-17.html"),
      fetch: fetchJkm,
      parse: (signal, at) => {
        const page = parseJkm(signal.raw);
        signal.reading_at = page.reading_at;
        return Date.parse(page.reading_at) <= at.getTime()
          ? deriveJkm(page, signal.id)
          : [];
      },
    },
    ...(!hour
      ? [
          {
            source: "met" as const,
            url: sources.met_forecast_url,
            fetch: fetchMetForecast,
            parse: (signal: Signal) => {
              if (!Array.isArray(JSON.parse(signal.raw)))
                throw new Error("Met forecast list missing");
              return [];
            },
          },
        ]
      : []),
  ];
}

function applySnapshot(
  db: Db,
  signal: Signal,
  records: DisruptionRecord[],
): number {
  return db.transaction(() => {
    saveSignal(db, signal);
    const count = upsertRecords(db, records);
    db.prepare(
      `
      UPDATE disruption_records SET status = 'expired'
      WHERE status = 'active' AND confirmed_by IS NULL
        AND id NOT IN (SELECT value FROM json_each(?))
        AND EXISTS (
          SELECT 1 FROM json_each(disruption_records.source_refs) ref
          JOIN signals ON signals.id = ref.value
          WHERE signals.source_url = ? AND signals.source = ?
        )
    `,
    ).run(
      JSON.stringify(records.map(({ id }) => id)),
      signal.source_url,
      signal.source,
    );
    return count;
  })();
}

function reserveFetch(db: Db, feed: Feed, at: Date): boolean {
  return db
    .transaction(() => {
      const cutoff = new Date(
        at.getTime() - sources.poll_interval_minutes * 60_000,
      ).toISOString();
      const recent = db
        .prepare(
          `
      SELECT 1 FROM signals WHERE source_url = ? AND julianday(fetched_at) > julianday(?)
    `,
        )
        .get(feed.url, cutoff);
      if (recent) return false;
      saveSignal(db, {
        id: signalId("poll-attempt", feed.url),
        source: feed.source,
        state: feed.state,
        source_url: feed.url,
        fetched_at: at.toISOString(),
        stale: true,
        raw: "",
      });
      return true;
    })
    .immediate();
}

async function pollFeed(
  db: Db,
  feed: Feed,
  at: Date,
  recorded: boolean,
): Promise<number> {
  if (!recorded && !reserveFetch(db, feed, at)) return 0;
  try {
    const raw =
      recorded && feed.fixture
        ? await readFile(feed.fixture, "utf8")
        : await feed.fetch();
    const signal: Signal = {
      id: signalId(recorded ? "recorded" : "live", feed.url, raw),
      source: feed.source,
      source_url: feed.url,
      state: feed.state,
      raw,
      fetched_at: at.toISOString(),
    };
    const records = feed.parse(signal, at);
    return applySnapshot(db, signal, records);
  } catch (error) {
    if (recorded) throw error;
    console.error(`Could not refresh ${feed.url}: ${String(error)}`);
    if (feed.source !== "jps") return 0;
    const last = db
      .prepare(
        `
      SELECT id, source, source_url, state, raw, reading_at FROM signals
      WHERE source_url = ? AND raw <> '' ORDER BY julianday(fetched_at) DESC, rowid DESC LIMIT 1
    `,
      )
      .get(feed.url) as Signal | undefined;
    if (!last) return 0;
    const signal = { ...last, fetched_at: at.toISOString(), stale: true };
    return applySnapshot(db, signal, feed.parse(signal, at));
  }
}

export async function pollSignals(db: Db): Promise<number> {
  const at = now();
  const recorded = mode() === "recorded";
  const hour = recorded ? await recordedHour(at) : undefined;
  const counts = await Promise.all(
    feeds(hour).map((feed) => pollFeed(db, feed, at, recorded)),
  );
  expireRecords(db, at);
  return counts.reduce((sum, count) => sum + count, 0);
}
