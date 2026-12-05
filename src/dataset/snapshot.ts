import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import config from "../../config/dataset.json";
import sources from "../../config/sources.json";
import names from "../../data/ref/padanan-daerah.json";
import {
  normalizeName,
  readCentres,
  readGauges,
  readWeather,
  type CentreDistrict,
  type GaugeDistrict,
} from "./readers";
import { readingTime } from "./time";

export interface GaugeReading extends GaugeDistrict {
  time: number;
  state: string;
  key: string;
}

export interface CentreReading extends CentreDistrict {
  time: number;
  key: string;
  stateCode: string;
}

const stateCodes = new Map(
  Object.entries(sources.state_names).flatMap(([code, name]) => [
    [normalizeName(name), code],
    [normalizeName(code), code],
  ]),
);
const stateAliases = new Map(
  Object.entries(names.registry_state).map(([alias, name]) => [
    normalizeName(alias),
    normalizeName(name),
  ]),
);
const districtAliases = new Map(
  Object.entries(config.district_aliases).map(([alias, name]) => [
    normalizeName(alias),
    normalizeName(name),
  ]),
);

function centreIdentity(district: CentreDistrict) {
  const stateName = normalizeName(district.state);
  const stateCode =
    stateCodes.get(stateAliases.get(stateName) ?? stateName) ?? district.state;
  const name = normalizeName(district.name);
  return {
    stateCode,
    key: `${normalizeName(stateCode)}:${districtAliases.get(name) ?? name}`,
  };
}

function folders(directory: string, pattern: RegExp) {
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && pattern.test(entry.name))
    .map((entry) => entry.name)
    .sort();
}

function* readingFolders(root: string, until: number) {
  for (const day of folders(root, /^\d{4}-\d{2}-\d{2}$/)) {
    const directory = join(root, day);
    for (const minute of folders(directory, /^\d{4}$/)) {
      const time = readingTime(
        `${day}T${minute.slice(0, 2)}:${minute.slice(2)}`,
      );
      if (time <= until) yield { time, path: join(directory, minute) };
    }
  }
}

function page(directory: string, files: Set<string>, name: string) {
  if (files.has(name)) return readFileSync(join(directory, name), "utf8");
  const compressed = `${name}.gz`;
  if (files.has(compressed))
    return gunzipSync(readFileSync(join(directory, compressed))).toString(
      "utf8",
    );
}

function centreRows(districts: CentreDistrict[], time: number) {
  const rows = new Map<string, CentreReading>();
  for (const district of districts) {
    const { key, stateCode } = centreIdentity(district);
    const previous = rows.get(key);
    if (!previous || (!previous.flood && district.flood)) {
      rows.set(key, { ...district, key, stateCode, time });
    } else if (district.flood) {
      previous.centres += district.centres;
      previous.evacuees += district.evacuees;
    }
  }
  return rows;
}

function gauges(directory: string, files: Set<string>, time: number) {
  const rows: GaugeReading[] = [];
  const states: string[] = [];
  for (const state of sources.state_codes) {
    const html = page(directory, files, `jps-${state}.html`);
    if (html === undefined) continue;
    states.push(state);
    for (const [name, district] of readGauges(html, time)) {
      rows.push({
        ...district,
        time,
        state,
        key: `${normalizeName(state)}:${name}`,
      });
    }
  }
  return { rows, states };
}

export function readSnapshot(root: string, until: number) {
  const readings = [];
  const weather = new Map<string, string[]>();
  let processed = 0;
  for (const { time, path } of readingFolders(root, until)) {
    const files = new Set(
      readdirSync(path, { withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => entry.name),
    );
    const jkm = page(path, files, "jkm-pps.html");
    const districts = jkm === undefined ? undefined : readCentres(jkm);
    const met = page(path, files, "met-warning.json");
    if (met !== undefined) readWeather(met, weather);
    readings.push({
      time,
      gauges: gauges(path, files, time),
      centres:
        districts === undefined ? undefined : centreRows(districts, time),
    });
    processed++;
    if (processed % 50 === 0) console.log(`Processed ${processed} readings`);
  }
  const warnings = [...weather.values()].sort((a, b) =>
    a[0].localeCompare(b[0], "en"),
  );
  return { readings, warnings };
}

export type Snapshot = ReturnType<typeof readSnapshot>;
