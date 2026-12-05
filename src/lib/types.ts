import type { Locale } from "./i18n";

export type OrderStatus =
  | "open"
  | "in_transit"
  | "held"
  | "awaiting_buyer"
  | "redirected"
  | "escalated"
  | "delivered"
  | "failed";

export interface Address {
  line: string;
  postcode: string;
  city: string;
  district: string;
  state: string;
}

export interface Order {
  id: string;
  seller_id: string;
  buyer_id: string;
  buyer_name: string;
  buyer_lang: Locale;
  buyer_phone_masked: string;
  address: Address;
  hub_id: string;
  items_summary: string;
  value_rm: number;
  cod: boolean;
  status: OrderStatus;
  promise_date: string;
  dispatched_at: string | null;
  created_at: string;
  pickup_point_id?: string | null;
}

export interface Signal {
  id: string;
  source: "jps" | "met" | "jkm" | "bulletin";
  source_url?: string | null;
  state?: string | null;
  fetched_at: string;
  reading_at?: string | null;
  raw: string;
  stale?: boolean;
}

export type DisruptionType = "flood" | "road_closure" | "storm" | "other";
export type Level = "watch" | "warning" | "danger";

export interface DisruptionEvidence {
  source: Signal["source"];
  reading_at: string;
  station?: string;
  value?: number;
  threshold?: number;
  centres?: number;
  evacuees?: number;
  title?: string;
  type?: DisruptionType;
  expires_at?: string;
}

export interface DisruptionRecord {
  id: string;
  type: DisruptionType;
  level: Level;
  state: string | null;
  district: string | null;
  source_refs: string[];
  confidence: number;
  starts_at: string;
  expires_at: string;
  summary_ms: string;
  summary_en: string;
  created_by: string;
  status?: "active" | "needs_review" | "expired";
  review_reason?: string | null;
  quote?: string | null;
  evidence?: DisruptionEvidence | null;
  confirmed_by?: string | null;
}

export type Action =
  | "deliver_as_normal"
  | "hold_at_hub"
  | "redirect_pickup_point"
  | "redirect_new_address"
  | "escalate";

export interface Proposal {
  order_id: string;
  disruption_ids: string[];
  action: Action;
  reason_code: string;
  reason_ms: string;
  reason_en: string;
  promise_date?: string | null;
  needs_buyer_reply: boolean;
  playbook_id: string;
  playbook_version: number;
  status?: OrderStatus;
  level?: Level;
  pickup_point_id?: string;
  new_address?: Address;
  message_template_id?: string;
}

export type GuardResult =
  { ok: true } | { ok: false; reason: string; fallback: "escalate" };

export interface AuditEntry {
  id: string;
  at: string;
  order_id: string;
  disruption_ids: string[];
  order_before: Order;
  playbook_id: string;
  playbook_version: number;
  proposal: Proposal;
  guard_result: GuardResult;
  action_taken: Action;
  actor: "agent" | `human:${string}`;
  message_id: string | null;
}

export type Intent =
  "still_here" | "relocated" | "unclear" | "complaint_or_money";

export interface ClassifiedReply {
  intent: Intent;
  place: string | null;
  evacuation_centre: boolean;
  district: string | null;
}

export interface Message {
  id: string;
  order_id: string;
  direction: "in" | "out";
  locale: Locale;
  at: string;
  template_id: string | null;
  template_vars?: Record<string, string> | null;
  text: string | null;
  intent: Intent | null;
  place: string | null;
  evacuation_centre: boolean | null;
  district: string | null;
  classifier_reason?: string | null;
  kind: "text" | "voice" | "call";
  audio_path: string | null;
  transcript: string | null;
}

export interface Escalation {
  id: string;
  order_id: string;
  created_at: string;
  reason: string;
  status: "open" | "resolved";
  resolved_at: string | null;
  resolved_by: string | null;
  resolution: "refund" | "cancel" | "compensate" | "note" | null;
  note: string | null;
}

export interface CompileEvent {
  run_id: string;
  sequence: number;
  elapsed_ms: number;
  kind: string;
  text: string;
  status: string;
}

export interface CompileRun {
  id: string;
  playbook_id: string;
  record_type: DisruptionType;
  status: string;
  started_at: string;
  finished_at: string | null;
  elapsed_ms: number | null;
  tests_passed: number | null;
  tests_total: number | null;
  files_changed: string[];
  error: string | null;
  replanned_order_ids: string[];
  replanned_count: number;
  promise_moved_count: number;
}

export type ReplayPolicy = "agent" | "deliver_anyway" | "hold_all";

export interface ReplaySummary {
  policy: ReplayPolicy;
  failed_attempts: number;
  delivered?: number;
  held_at_end?: number;
  avoided_vs_deliver_anyway: number;
  avoided_vs_hold_all: number;
  resolved_without_human_share: number;
  escalations: number;
  messages_sent: number;
  replies_handled: number;
  late_orders: number;
  avg_days_late: number;
  model_calls: number;
  cost_per_10k_orders: number;
  touched_share: number;
  coverage: {
    labelled: number;
    gauges: number;
    warnings: number;
    relief_centres: number;
  } | null;
}

export interface HourEntry {
  at: string;
  districts: {
    district: string;
    state: string;
    level: Level;
    needs_action: number;
    evidence: DisruptionEvidence | null;
  }[];
  totals: {
    needs_action: number;
    watch: number;
    awaiting_buyer: number;
    held: number;
    redirected: number;
    escalated: number;
  };
  orders: {
    order_id: string;
    level: Level;
    action: Action;
    status: OrderStatus;
  }[];
  sources: Signal["source"][];
}

export interface PlaybookMeta {
  id: string;
  version: number;
  disruption_types: DisruptionType[];
  citations: string[];
  description_ms: string;
  description_en: string;
}

export interface RegistryEntry {
  id: string;
  version: number;
  enabled: boolean;
  priority: number;
  approved_by: string | null;
  approved_at: string | null;
}

export interface PickupPoint {
  id: string;
  district: string;
  state: string;
  name: string;
  synthetic: boolean;
}

export interface PlaybookContext {
  now: Date;
  latest_reply: (ClassifiedReply & { at: string }) | null;
  last_question_at: string | null;
  pickup_point: PickupPoint | null;
  config: {
    promise: typeof import("../../config/promise.json");
    actions: typeof import("../../config/actions.json");
  };
}

export interface Playbook {
  meta: PlaybookMeta;
  propose(
    order: Order,
    records: DisruptionRecord[],
    context: PlaybookContext,
  ): Proposal | null;
}
