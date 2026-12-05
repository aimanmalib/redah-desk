import type { DeskSignal } from "./signals";
import clock from "../../config/clock.json";
import registry from "../../config/playbooks.json";
import templates from "../../config/templates.json";
import type {
  CompileEvent,
  CompileRun,
  DisruptionRecord,
  Escalation,
  HourEntry,
  Message,
  Order,
  Proposal,
  RegistryEntry,
  ReplaySummary,
  Signal,
} from "../lib/types";
import {
  laneStatuses,
  officialSources,
  type DeskOrder,
  type District,
} from "./board";

const at = clock.demo_now;
const day = at.slice(0, 10);
const readingAt = `${day}T13:10:00+08:00`;
const districts = [
  ["Klang", "Selangor", 69],
  ["Kuala Selangor", "Selangor", 18],
  ["Larut, Matang dan Selama", "Perak", 18],
  ["Sibu", "Sarawak", 15],
  ["Manjung", "Perak", 15],
  ["Kerian", "Perak", 10],
  ["Hilir Perak", "Perak", 8],
  ["Kampar", "Perak", 6],
] as const;

const records: DisruptionRecord[] = districts.map(([district, state], i) => {
  const gauge = i === 0 || i === 5;
  return {
    id: `fixture-record-${i}`,
    type: "flood",
    level: gauge ? "danger" : "warning",
    state,
    district,
    source_refs: [gauge ? "fixture-jps" : "fixture-jkm"],
    confidence: 0.9,
    starts_at: readingAt,
    expires_at: at,
    summary_ms: district,
    summary_en: district,
    created_by: "fixture",
    evidence: gauge
      ? {
          source: "jps",
          reading_at: at,
          station: i === 0 ? "Sungai Rasau" : "Sungai Kerian",
          value: 4.2,
          threshold: 4,
          type: "flood",
        }
      : {
          source: "jkm",
          reading_at: readingAt,
          centres: i === 1 ? 6 : 2,
          evacuees: 224,
          type: "flood",
        },
  };
});

const signals: Signal[] = officialSources.map((source) => ({
  id: `fixture-${source}`,
  source,
  fetched_at: at,
  reading_at: source === "jkm" ? readingAt : at,
  raw: "",
}));

const orders = districts
  .flatMap(([district, state, count], i) =>
    Array.from({ length: count }, (_, j) => ({
      district,
      state,
      sequence: j,
      record: records[i],
    })),
  )
  .map(({ district, state, sequence, record }, i): DeskOrder => {
    const id = i === 82 ? "RDH-30871" : `RDH-${31000 + i}`;
    const lane =
      i === 82
        ? 2
        : i >= 157
          ? 3
          : i >= 145
            ? 2
            : record.level === "danger" && sequence < 48
              ? 1
              : 0;
    const status = laneStatuses[lane];
    const action =
      lane === 2
        ? "redirect_pickup_point"
        : lane === 3
          ? "escalate"
          : "hold_at_hub";
    const order: Order = {
      id,
      seller_id: i < 4 || i === 82 ? "demo" : `seller-${i % 40}`,
      buyer_id: i === 82 ? "b-0001" : `buyer-${i}`,
      buyer_name: i === 82 ? "Rohani" : "Aina",
      buyer_lang: i === 82 ? "ms" : "en",
      buyer_phone_masked: "••• ••• 1234",
      address: {
        line: "Jalan Besar",
        postcode: "45000",
        city: district,
        district,
        state,
      },
      hub_id: "fixture-hub",
      items_summary: "Buku",
      value_rm: 20,
      cod: i % 2 === 0,
      status,
      promise_date: `${day.slice(0, 8)}20`,
      dispatched_at: null,
      created_at: at,
    };
    const proposal: Proposal = {
      order_id: id,
      disruption_ids: [record.id],
      action,
      reason_code: "fixture",
      reason_ms: record.summary_ms,
      reason_en: record.summary_en,
      needs_buyer_reply: lane === 0,
      playbook_id: "flood",
      playbook_version: 1,
      status,
      level: record.level,
    };
    return {
      order,
      proposal,
      action,
      level: record.level,
      rowid: i === 82 ? 160 : i + 1,
      records: [record],
      messages: lane === 0 || i === 82 ? fixtureThread(order, i === 82) : [],
      at,
      previousPromise: `${day.slice(0, 8)}19`,
    };
  });

function fixtureThread(order: Order, replied: boolean): Message[] {
  const question: Message = {
    id: `${order.id}-asked`,
    order_id: order.id,
    direction: "out",
    locale: order.buyer_lang,
    at,
    template_id: "ask_still_here",
    template_vars: {
      buyer_name: order.buyer_name,
      order_id: order.id,
      items: order.items_summary,
      district: order.address.district,
      address_line: order.address.line,
      disruption: order.buyer_lang === "ms" ? "banjir" : "flood",
    },
    text: null,
    intent: null,
    place: null,
    evacuation_centre: null,
    district: null,
    kind: "text",
    audio_path: null,
    transcript: null,
  };
  if (!replied) return [question];
  return [
    question,
    {
      ...question,
      id: `${order.id}-reply`,
      direction: "in",
      template_id: null,
      template_vars: null,
      intent: "relocated",
      place: "PPS Kuala Selangor",
      district: "Kuala Selangor",
      evacuation_centre: true,
      text: "Saya di PPS Kuala Selangor.",
    },
  ];
}

const board: District[] = districts.map(
  ([district, state, needs_action], i) => ({
    district,
    state,
    needs_action,
    type: records[i].type,
    level: records[i].level,
    evidence: records[i].evidence ?? null,
  }),
);

const hours: HourEntry[] = [25, 25, 90, 90, 159].map((count, i) => {
  const at = `${day}T${11 + i}:14:00+08:00`;
  const snapshot = orders.slice(0, count);
  const byDistrict = board
    .map((district) => ({
      ...district,
      needs_action: snapshot.filter(
        ({ order }) => order.address.district === district.district,
      ).length,
    }))
    .filter(({ needs_action }) => needs_action);
  return {
    at,
    districts: byDistrict,
    totals: {
      needs_action: count,
      watch: 0,
      awaiting_buyer: snapshot.filter(
        ({ order }) => order.status === "awaiting_buyer",
      ).length,
      held: snapshot.filter(({ order }) => order.status === "held").length,
      redirected: snapshot.filter(({ order }) => order.status === "redirected")
        .length,
      escalated: snapshot.filter(({ order }) => order.status === "escalated")
        .length,
    },
    orders: snapshot.map(({ order, level, action }) => ({
      order_id: order.id,
      level,
      action,
      status: order.status,
    })),
    sources: i < 2 ? ["jps", "met"] : [...officialSources],
  };
});

const queue: Escalation[] = orders
  .filter(({ action }) => action === "escalate")
  .map(({ order }) => ({
    id: order.id,
    order_id: order.id,
    created_at: at,
    reason: "unclear",
    status: "open",
    resolved_at: null,
    resolved_by: null,
    resolution: null,
    note: null,
  }));

export type DeskSnapshot = {
  highest?: number;
  at: string;
  orders: DeskOrder[];
  board: District[];
  signals: DeskSignal[];
  sources: Signal["source"][];
  queue: Escalation[];
  playbooks: RegistryEntry[];
  hours: HourEntry[];
  historicalOrders?: Order[];
  replay: ReplaySummary[];
  bulletin: {
    text: string;
    records: DisruptionRecord[];
    recorded: boolean;
    sourceId: string;
  } | null;
  compile: { run: CompileRun; events: CompileEvent[] } | null;
  approval: { sourceId: string | null; orderIds: string[] } | null;
};

export function fixtureDesk(): DeskSnapshot {
  return {
    at,
    orders,
    board,
    signals,
    sources: [...officialSources],
    queue,
    playbooks: registry,
    hours,
    replay: [],
    bulletin: null,
    compile: null,
    approval: null,
  };
}

export function fixtureOrder(id: string) {
  return (
    orders.find(({ order }) => order.id === id || order.buyer_id === id) ??
    (id === "demo"
      ? orders.find(({ order }) => order.id === "RDH-30871")
      : undefined)
  );
}

export { templates };
