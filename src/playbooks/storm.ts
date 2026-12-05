import sources from "../../config/sources.json";
import en from "../../locales/en/engine.json";
import ms from "../../locales/ms/engine.json";
import type { DisruptionRecord, Order } from "../lib/types";
import { floodRules } from "./flood";
import type { PlaybookContext, PlaybookMeta, Proposal } from "./types";

export const meta: PlaybookMeta = {
  id: "storm",
  version: 1,
  disruption_types: ["storm"],
  citations: [sources.met_warning_url],
  description_ms: ms.storm_description,
  description_en: en.storm_description,
};

export function propose(
  order: Order,
  records: DisruptionRecord[],
  context: PlaybookContext,
): Proposal | null {
  return floodRules(meta, order, records, context);
}
