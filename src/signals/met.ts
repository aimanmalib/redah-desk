import { z } from "zod";
import sources from "../../config/sources.json";
import thresholds from "../../config/thresholds.json";
import type { DisruptionRecord } from "../lib/types";
import { districtsInState, matchDistrict, stateName } from "./districts";
import { fetchText, malaysiaTime, signalId } from "./source";

const warnings = z.array(
  z.object({
    warning_issue: z.object({
      issued: z.string(),
      title_bm: z.string(),
      title_en: z.string(),
    }),
    valid_from: z.string().nullable(),
    valid_to: z.string().nullable(),
    text_en: z.string(),
  }),
);
type Warning = z.infer<typeof warnings>[number];

export function parseMet(raw: string) {
  return warnings.parse(JSON.parse(raw));
}

export function fetchMetWarnings(): Promise<string> {
  return fetchText(sources.met_warning_url);
}

export function fetchMetForecast(): Promise<string> {
  return fetchText(sources.met_forecast_url);
}

function timeInSection(text: string, endOfDay: boolean): string | null {
  const match =
    /^(?:(\d{1,2}:\d{2}\s*[AP]M)\s*;\s*)?(?:[A-Za-z]+,\s*)?(\d{1,2} [A-Za-z]+ \d{4})/i.exec(
      text.trim(),
    );
  if (!match) return null;
  const stamp = Date.parse(
    `${match[2]} ${match[1] ?? (endOfDay ? "23:59:59" : "00:00:00")} GMT+0800`,
  );
  return Number.isFinite(stamp) ? new Date(stamp).toISOString() : null;
}

function sections(warning: Warning) {
  const from = warning.valid_from && malaysiaTime(warning.valid_from);
  const to = warning.valid_to && malaysiaTime(warning.valid_to);
  if (!from || !to) return [];
  return warning.text_en
    .split(/\b\d+\)\s+|\bSECTION [A-Z]:/i)
    .flatMap((section) => {
      const match =
        /\bstate(?:s)? of\s+([\s\S]+?)\s+(?:within the period of\s+([\s\S]+?)\s+)?until\s+([\s\S]+)/i.exec(
          section,
        );
      if (!match) return [];
      const [, area, start, end] = match;
      const sectionStart = (start && timeInSection(start, false)) || from;
      const sectionEnd = timeInSection(end, true) ?? to;
      const starts_at = sectionStart > from ? sectionStart : from;
      const expires_at = sectionEnd < to ? sectionEnd : to;
      return starts_at < expires_at ? [{ area, starts_at, expires_at }] : [];
    });
}

function splitAreas(text: string): string[] {
  return text
    .split(/,(?![^()]*\))|\s+and\s+(?![^()]*\))/i)
    .map((name) => name.trim())
    .filter(Boolean);
}

function districtNames(group: string): string[] {
  const colon = group.indexOf(":");
  if (colon >= 0) {
    return splitAreas(group.slice(colon + 1)).flatMap((region) => {
      const bracket = /\(([^)]+)\)/.exec(region);
      return bracket ? splitAreas(bracket[1]) : [region];
    });
  }
  const bracket = /\(([^)]+)\)/.exec(group);
  return bracket ? splitAreas(bracket[1]) : [];
}

function sectionRecords(
  warning: Warning,
  section: ReturnType<typeof sections>[number],
  sourceId: string,
): DisruptionRecord[] {
  const { issued, title_bm, title_en } = warning.warning_issue;
  const reading_at = malaysiaTime(issued) ?? section.starts_at;
  return section.area.split(/\s*[•;]\s*/).flatMap((group) => {
    const state = stateName(group.split(/[:(]/, 1)[0]);
    const named = districtNames(group);
    const wholeState = named.length === 0;
    const names = wholeState ? districtsInState(state) : named;
    return (names.length ? names : [group]).map((name) => {
      const district =
        wholeState && names.length ? name : matchDistrict(state, name, "met");
      return {
        id: signalId("met-record", issued, title_en, state, district ?? name),
        type: "storm",
        level: "watch",
        state,
        district,
        source_refs: [sourceId],
        confidence: thresholds.met_confidence,
        starts_at: section.starts_at,
        expires_at: section.expires_at,
        summary_ms: `${title_bm}: ${district ?? name}`,
        summary_en: `${title_en}: ${district ?? name}`,
        created_by: "met-rule",
        status: district ? "active" : "needs_review",
        review_reason: district
          ? null
          : `Unknown warning area: ${name} (${state})`,
        evidence: {
          source: "met",
          reading_at,
          title: title_en,
          expires_at: section.expires_at,
        },
      };
    });
  });
}

export function deriveMet(
  input: Warning[],
  sourceId: string,
): DisruptionRecord[] {
  const records = new Map<string, DisruptionRecord>();
  for (const warning of input) {
    if (
      !/thunderstorms?|heavy rain|continuous rain/i.test(
        warning.warning_issue.title_en,
      )
    )
      continue;
    for (const section of sections(warning)) {
      for (const record of sectionRecords(warning, section, sourceId)) {
        const previous = records.get(record.id);
        if (previous) {
          record.starts_at = [previous.starts_at, record.starts_at].sort()[0];
          record.expires_at =
            previous.expires_at > record.expires_at
              ? previous.expires_at
              : record.expires_at;
          if (record.evidence) record.evidence.expires_at = record.expires_at;
        }
        records.set(record.id, record);
      }
    }
  }
  return [...records.values()];
}
