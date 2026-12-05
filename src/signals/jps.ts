import { load } from "cheerio";
import sources from "../../config/sources.json";
import { fetchText, malaysiaTime, numeric } from "./source";

export interface StationReading {
  station_id: string;
  station_name: string;
  state: string;
  district: string;
  main_basin: string;
  sub_basin: string;
  reading_at: string | null;
  level: number | null;
  normal: number | null;
  alert: number | null;
  warning: number | null;
  danger: number | null;
}

export function jpsUrl(code: string): string {
  return sources.jps_url.replace("<CODE>", encodeURIComponent(code));
}

export function fetchJps(code: string): Promise<string> {
  return fetchText(jpsUrl(code));
}

const expectedHeaders = [
  "No.",
  "Station ID",
  "Station Name",
  "District",
  "Main Basin",
  "Sub River Basin",
  "Last Updated",
  "Water Level (m)",
  "Threshold",
  "Normal",
  "Alert",
  "Warning",
  "Danger",
];

export function parseJps(html: string, code: string): StationReading[] {
  const $ = load(html);
  const state =
    sources.state_names[code as keyof typeof sources.state_names] ?? code;
  const table = $("table")
    .filter((_, element) => /Station ID/i.test($(element).find("th").text()))
    .first();
  if (!table.length) throw new Error("JPS station table missing");
  const headers = table
    .find("tr > th")
    .map((_, cell) =>
      $(cell)
        .text()
        .trim()
        .replace(/\s+/g, " ")
        .replace(/\(Graph\)$/, ""),
    )
    .get();
  if (
    headers.length !== expectedHeaders.length ||
    headers.some((header, index) => header !== expectedHeaders[index])
  ) {
    throw new Error("JPS station table schema changed");
  }
  return table
    .find("tr")
    .toArray()
    .flatMap((row) => {
      const cells = $(row)
        .children("td")
        .map((_, td) => $(td).text().trim())
        .get();
      const [
        ,
        station_id,
        station_name,
        district,
        main_basin,
        sub_basin,
        time,
        level,
        normal,
        alert,
        warning,
        danger,
      ] = cells;
      if (cells.length < 12 || !station_id) return [];
      const match =
        /^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}:\d{2})(?::(\d{2}))?$/.exec(time);
      const reading_at = match
        ? malaysiaTime(
            `${match[3]}-${match[2]}-${match[1]}T${match[4]}:${match[5] ?? "00"}`,
          )
        : null;
      return [
        {
          station_id,
          station_name,
          state,
          district,
          main_basin,
          sub_basin,
          reading_at,
          level: numeric(level),
          normal: numeric(normal),
          alert: numeric(alert),
          warning: numeric(warning),
          danger: numeric(danger),
        },
      ];
    });
}
