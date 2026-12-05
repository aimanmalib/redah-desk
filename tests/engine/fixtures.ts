import type {
  DisruptionRecord,
  Order,
  PlaybookContext,
  Proposal,
} from "../../src/lib/types";
import promise from "../../config/promise.json";
import actions from "../../config/actions.json";
import { points } from "../../config/pickup-points.json";

export const at = "2026-11-17T07:30:00Z";
export const order: Order = {
  id: "order",
  seller_id: "seller",
  buyer_id: "buyer",
  buyer_name: "Mira",
  buyer_lang: "ms",
  buyer_phone_masked: "***",
  address: {
    line: "1 Jalan Baru",
    postcode: "41000",
    city: "Klang",
    district: "Klang",
    state: "SELANGOR",
  },
  hub_id: "hub",
  items_summary: "Books",
  value_rm: 15,
  cod: true,
  status: "in_transit",
  promise_date: "2026-11-17",
  dispatched_at: at,
  created_at: at,
};
export const record: DisruptionRecord = {
  id: "flood",
  type: "flood",
  level: "danger",
  district: "Klang",
  state: "SELANGOR",
  source_refs: ["gauge"],
  confidence: 0.9,
  starts_at: at,
  expires_at: "2026-11-17T10:00:00Z",
  summary_ms: "Banjir",
  summary_en: "Flood",
  created_by: "jps-rule",
};
export const context: PlaybookContext = {
  now: new Date(at),
  latest_reply: null,
  last_question_at: null,
  pickup_point:
    points.find((point) => point.district === order.address.district) ?? null,
  config: { promise, actions },
};
export const relocated = {
  intent: "relocated",
  place: "PPS Klang",
  district: "Klang",
  evacuation_centre: true,
  at,
} as const;
export const proposal: Proposal = {
  order_id: order.id,
  disruption_ids: [record.id],
  action: "hold_at_hub",
  reason_code: "hold",
  reason_ms: "Tahan",
  reason_en: "Hold",
  needs_buyer_reply: false,
  playbook_id: "flood",
  playbook_version: 1,
  promise_date: "2026-11-18",
};
