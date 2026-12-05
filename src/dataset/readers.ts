import { load } from "cheerio";
import config from "../../config/dataset.json";
import { HOUR, malaysiaTime } from "./time";

export const levels = [
  "tiada",
  "normal",
  "watch",
  "warning",
  "danger",
] as const;
export const WARNING = levels.indexOf("warning");

export interface GaugeDistrict {
  name: string;
  stations: number;
  counted: number;
  level: number;
  watch: number;
  warning: number;
  danger: number;
}

export interface CentreDistrict {
  state: string;
  name: string;
  flood: boolean;
  centres: number;
  evacuees: number;
}

export function emptyDistrict(name: string): GaugeDistrict {
  return {
    name,
    stations: 0,
    counted: 0,
    level: 0,
    watch: 0,
    warning: 0,
    danger: 0,
  };
}

export function normalizeName(name: string) {
  return name.toLowerCase().replaceAll(",", " ").replace(/\s+/g, " ").trim();
}

function gaugeLevel(cells: string[], time: number) {
  const [, , , , , , updated, water, , alert, warning, danger] = cells;
  const stamp = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}:\d{2})$/.exec(updated);
  if (!stamp) return 0;
  const updatedTime = malaysiaTime(
    `${stamp[3]}-${stamp[2]}-${stamp[1]}T${stamp[4]}`,
  );
  const [value, watch, warn, dangerous] = [water, alert, warning, danger].map(
    (cell) => (cell === "" ? NaN : Number(cell)),
  );
  if (
    ![updatedTime, value, warn, dangerous].every(Number.isFinite) ||
    time - updatedTime > config.fresh_hours * HOUR ||
    value <= -9000 ||
    warn <= 0 ||
    dangerous <= 0
  )
    return 0;
  if (value >= dangerous) return 4;
  if (value >= warn) return 3;
  if (Number.isFinite(watch) && watch > 0 && value >= watch) return 2;
  return 1;
}

export function readGauges(html: string, time: number) {
  const $ = load(html);
  const districts = new Map<string, GaugeDistrict>();
  $("tr").each((_, row) => {
    const cells = $(row)
      .children("th, td")
      .map((_, cell) => $(cell).text().trim())
      .get();
    if (cells.length < 12 || !/^\d+$/.test(cells[0])) return;
    const name = cells[3];
    const key = normalizeName(name);
    const district = districts.get(key) ?? emptyDistrict(name);
    const level = gaugeLevel(cells, time);
    district.stations++;
    district.counted += Number(level > 0);
    district.watch += Number(level === 2);
    district.warning += Number(level === 3);
    district.danger += Number(level === 4);
    district.level = Math.max(district.level, level);
    districts.set(key, district);
  });
  return districts;
}

export function readCentres(html: string): CentreDistrict[] | undefined {
  const $ = load(html);
  const header = $("tr")
    .filter((_, row) =>
      $(row)
        .children("th, td")
        .toArray()
        .some((cell) => $(cell).text().trim() === "BENCANA"),
    )
    .first();
  if (!header.length) return undefined;
  const districts: CentreDistrict[] = [];
  header
    .closest("table")
    .find("tr")
    .each((_, row) => {
      if (row === header[0]) return;
      const cells = $(row)
        .children("td")
        .map((_, cell) => $(cell).text().trim())
        .get();
      if (cells.length < 7 || cells.some((cell) => cell === "JUMLAH")) return;
      const [type, state, name, centres, , evacuees] = cells;
      districts.push({
        state,
        name,
        flood: normalizeName(type) === "banjir",
        centres: Number(centres.replaceAll(",", "")),
        evacuees: Number(evacuees.replaceAll(",", "")),
      });
    });
  return districts;
}

interface WeatherItem {
  warning_issue: {
    issued: string | null;
    title_en: string | null;
    title_bm: string | null;
  };
  valid_from: string | null;
  valid_to: string | null;
  heading_en: string | null;
  text_en: string | null;
  text_bm: string | null;
}

export function readWeather(json: string, rows: Map<string, string[]>) {
  for (const item of JSON.parse(json) as WeatherItem[]) {
    const { issued, title_en, title_bm } = item.warning_issue;
    const row = [
      issued,
      title_en,
      title_bm,
      item.valid_from,
      item.valid_to,
      item.heading_en,
      item.text_en,
      item.text_bm,
    ].map((field) => field ?? "");
    const key = JSON.stringify(row.slice(0, 6));
    if (!rows.has(key)) rows.set(key, row);
  }
}
