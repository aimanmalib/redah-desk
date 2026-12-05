import { load } from "cheerio";
import sources from "../../config/sources.json";
import thresholds from "../../config/thresholds.json";
import type { DisruptionRecord } from "../lib/types";
import { matchDistrict, stateName } from "./districts";
import { fetchText, hourMs, numeric, signalId } from "./source";

export function fetchJkm(): Promise<string> {
  return fetchText(sources.jkm_pps_url);
}

export function parseJkm(html: string) {
  const $ = load(html);
  const match =
    /(?:Dikemaskini|Dikemas kini) pada\s+(\d{1,2}\s+[A-Za-z]+\s+\d{4}),?\s+(\d{1,2}:\d{2}\s*[AP]M)/i.exec(
      $("body").text(),
    );
  const timestamp = match
    ? Date.parse(`${match[1]} ${match[2]} GMT+0800`)
    : NaN;
  const reading_at = Number.isFinite(timestamp)
    ? new Date(timestamp).toISOString()
    : null;
  const table = $("table")
    .filter((_, el) =>
      $(el)
        .find("th")
        .toArray()
        .some((th) => $(th).text().trim() === "BENCANA"),
    )
    .first();
  if (!reading_at || !table.length)
    throw new Error("JKM statistics table or update time missing");
  const rows = table
    .find("tbody tr")
    .toArray()
    .flatMap((row) => {
      const fields = $(row)
        .children("td")
        .map((_, td) => $(td).text().trim())
        .get();
      if (fields.length !== 7) return [];
      const [disaster, state, district, centres, families, evacuees, capacity] =
        fields;
      return [
        {
          disaster,
          state,
          district,
          centres: numeric(centres) ?? 0,
          families: numeric(families),
          evacuees: numeric(evacuees),
          capacity: numeric(capacity.replace(/%$/, "")),
          reading_at,
        },
      ];
    });
  return { reading_at, rows };
}

export function deriveJkm(
  page: ReturnType<typeof parseJkm>,
  sourceId: string,
): DisruptionRecord[] {
  const reading_at = page.reading_at;
  const expires_at = new Date(
    Date.parse(reading_at) + thresholds.pps_expiry_hours * hourMs,
  ).toISOString();
  return page.rows
    .filter((row) => row.centres > 0)
    .map((row) => {
      const state = stateName(row.state);
      const district = matchDistrict(state, row.district, "jkm");
      return {
        id: signalId(
          "jkm-record",
          state,
          district ?? row.district,
          row.disaster,
          reading_at,
        ),
        type: row.disaster.toLowerCase() === "banjir" ? "flood" : "other",
        level: "warning",
        state,
        district,
        source_refs: [sourceId],
        confidence: thresholds.pps_confidence,
        starts_at: reading_at,
        expires_at,
        created_by: "jkm-rule",
        status: district ? "active" : "needs_review",
        review_reason: district ? null : `Unknown district: ${row.district}`,
        summary_ms: `${row.district}: ${row.centres} PPS, ${row.evacuees ?? "—"} mangsa`,
        summary_en: `${row.district}: ${row.centres} relief centres, ${row.evacuees ?? "—"} evacuees`,
        evidence: {
          source: "jkm",
          reading_at,
          centres: row.centres,
          evacuees: row.evacuees ?? undefined,
          title: row.disaster,
        },
      };
    });
}
