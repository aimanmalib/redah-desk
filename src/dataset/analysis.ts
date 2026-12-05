import config from "../../config/dataset.json";
import { WARNING } from "./readers";
import type { CentreReading, GaugeReading, Snapshot } from "./snapshot";
import { HOUR } from "./time";

interface Timed {
  time: number;
}

function indexBy<T, K>(items: Iterable<T>, key: (item: T) => K) {
  const index = new Map<K, T[]>();
  for (const item of items) {
    const group = key(item);
    const rows = index.get(group) ?? [];
    rows.push(item);
    index.set(group, rows);
  }
  return index;
}

function lowerBound(rows: Timed[], time: number) {
  let start = 0;
  let end = rows.length;
  while (start < end) {
    const mid = Math.floor((start + end) / 2);
    if (rows[mid].time < time) start = mid + 1;
    else end = mid;
  }
  return start;
}

function window<T extends Timed>(rows: T[], start: number, end: number) {
  return rows.slice(lowerBound(rows, start), lowerBound(rows, end + 1));
}

function maxLevel(gauges: GaugeReading[]) {
  return gauges.reduce((max, row) => Math.max(max, row.level), 0);
}

function opening(
  centre: CentreReading,
  centres: CentreReading[],
  gauges: GaugeReading[],
  statePages: Timed[],
) {
  const { time } = centre;
  const latestPage = statePages[lowerBound(statePages, time + 1) - 1];
  const atPage = latestPage && gauges[lowerBound(gauges, latestPage.time)];
  return {
    centre,
    peak: window(centres, time, time + config.peak_hours * HOUR).reduce(
      (max, row) => Math.max(max, row.evacuees),
      0,
    ),
    stations: atPage?.time === latestPage?.time ? (atPage?.stations ?? 0) : 0,
    windows: new Map(
      config.windows_hours.map((hours) => {
        const before = window(gauges, time - hours * HOUR, time);
        const firstWarning = before.find((row) => row.level >= WARNING);
        return [
          hours,
          {
            level: maxLevel(before),
            lead: firstWarning
              ? ((time - firstWarning.time) / HOUR).toFixed(1)
              : "",
          },
        ];
      }),
    ),
    after: maxLevel(window(gauges, time, time + config.after_hours * HOUR)),
  };
}

function openings(
  jkm: Snapshot["readings"],
  floods: Map<string, CentreReading[]>,
  gauges: Map<string, GaugeReading[]>,
  pages: Map<string, Timed[]>,
) {
  const rows = [];
  let alreadyOpen = 0;
  for (const [key, centres] of floods) {
    for (const [index, centre] of centres.entries()) {
      const start = centre.time - config.absent_hours * HOUR;
      const prior = lowerBound(jkm, centre.time) - lowerBound(jkm, start);
      if (prior < config.min_readings) {
        if (index === 0) alreadyOpen++;
        continue;
      }
      if (index > 0 && centres[index - 1].time >= start) continue;
      rows.push(
        opening(
          centre,
          centres,
          gauges.get(key) ?? [],
          pages.get(centre.stateCode) ?? [],
        ),
      );
    }
  }
  rows.sort((a, b) => a.centre.time - b.centre.time);
  return { rows, alreadyOpen };
}

function onsets(
  jkm: Snapshot["readings"],
  floods: Map<string, CentreReading[]>,
  gaugeIndex: Map<string, GaugeReading[]>,
) {
  if (jkm.length === 0) return [];
  const first = jkm[0].time;
  const last = jkm[jkm.length - 1].time;
  const rows = [];
  for (const [key, gauges] of gaugeIndex) {
    let previousWarning = -Infinity;
    for (const [index, gauge] of gauges.entries()) {
      if (gauge.level < WARNING) continue;
      const start = gauge.time - config.absent_hours * HOUR;
      const qualifies =
        gauge.time >= first &&
        previousWarning < start &&
        index - lowerBound(gauges, start) >= config.min_readings;
      previousWarning = gauge.time;
      if (!qualifies) continue;
      const centres = floods.get(key) ?? [];
      const follow = gauge.time + config.follow_hours * HOUR;
      const seen =
        centres[lowerBound(centres, gauge.time - config.lead_hours * HOUR)];
      const followed = Boolean(seen && seen.time <= follow);
      rows.push({
        gauge,
        followed,
        delay: followed
          ? Math.max(0, (seen.time - gauge.time) / HOUR).toFixed(1)
          : "",
        complete: last >= follow,
      });
    }
  }
  return rows.sort((a, b) => a.gauge.time - b.gauge.time);
}

export function analyze(snapshot: Snapshot) {
  const jps = snapshot.readings.filter(
    ({ gauges }) => gauges.states.length > 0,
  );
  const jkm = snapshot.readings.filter(({ centres }) => centres !== undefined);
  const gauges = indexBy(
    jps.flatMap(({ gauges }) => gauges.rows),
    (row) => row.key,
  );
  const floods = indexBy(
    jkm.flatMap(({ centres }) =>
      [...(centres?.values() ?? [])].filter((row) => row.flood),
    ),
    (row) => row.key,
  );
  const pages = indexBy(
    jps.flatMap(({ gauges, time }) =>
      gauges.states.map((state) => ({ state, time })),
    ),
    (row) => row.state,
  );
  return {
    jps,
    jkm,
    gauges,
    openings: openings(jkm, floods, gauges, pages),
    onsets: onsets(jkm, floods, gauges),
  };
}

export type Analysis = ReturnType<typeof analyze>;
