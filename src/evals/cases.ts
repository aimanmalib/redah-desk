import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { ClassifiedReply, DisruptionRecord } from "../lib/types";
import { parseCsv } from "./csv";

export type NoticeFields = Pick<
  DisruptionRecord,
  "type" | "state" | "district"
>;
type WarningSettings = { count: number; max_chars: number; titles: string[] };

function fixture(...paths: string[]) {
  return readFileSync(join("data", "fixtures", ...paths), "utf8");
}

export function replyCases() {
  const expected: Record<string, ClassifiedReply> = JSON.parse(
    fixture("replies", "expected.json"),
  );
  return readdirSync("data/fixtures/replies")
    .filter((name) => name.endsWith(".txt"))
    .sort()
    .map((name) => {
      if (!expected[name])
        throw new Error(`Missing expected reply for ${name}`);
      return { name, text: fixture("replies", name), expected: expected[name] };
    });
}

export function noticeCases() {
  return ["bulletin-landslide", "bulletin-landslide-live"].map((stem) => {
    const name = `${stem}.txt`;
    const expected: NoticeFields[] = JSON.parse(
      fixture(`${stem}.records.json`),
    );
    return { name, text: fixture(name), expected };
  });
}

export function warningCases(csvText: string, settings: WarningSettings) {
  const seen = new Set<string>();
  const kept = parseCsv(csvText).filter(({ title_en, text_en }) => {
    if (
      !settings.titles.includes(title_en) ||
      !text_en?.trim() ||
      text_en.length > settings.max_chars ||
      seen.has(text_en)
    )
      return false;
    seen.add(text_en);
    return true;
  });
  kept.sort(
    (left, right) =>
      left.issued.localeCompare(right.issued) ||
      left.text_en.localeCompare(right.text_en),
  );
  const count = Math.min(settings.count, kept.length);
  return Array.from({ length: count }, (_, index) => {
    const { issued, title_en, text_en } =
      kept[Math.floor((index * kept.length) / count)];
    return {
      id: `${issued} ${title_en}`,
      text: text_en,
      pasted_at: `${issued}+08:00`,
    };
  });
}
