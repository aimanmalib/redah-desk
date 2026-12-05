import sources from "../../config/sources.json";
import en from "../../locales/en/engine.json";
import ms from "../../locales/ms/engine.json";
import { hourMs } from "../engine/calendar";
import { holdPromise } from "../engine/promise";
import { highestLevel } from "../engine/records";
import type { DisruptionRecord, Order } from "../lib/types";
import type { PlaybookContext, PlaybookMeta, Proposal } from "./types";

export const meta: PlaybookMeta = {
  id: "flood",
  version: 1,
  disruption_types: ["flood"],
  citations: [sources.jps_url, sources.jkm_pps_url],
  description_ms: ms.flood_description,
  description_en: en.flood_description,
};

type Decision = Pick<Proposal, "action"> &
  Partial<Proposal> & { reason: keyof typeof en };

function relocation(order: Order, context: PlaybookContext): Decision | null {
  const { latest_reply: reply, pickup_point: point } = context;
  if (reply?.intent !== "relocated") return null;
  if (
    !reply.evacuation_centre &&
    reply.district === order.address.district &&
    reply.place?.trim()
  ) {
    return {
      action: "redirect_new_address",
      reason: "buyer_relocated",
      new_address: { ...order.address, line: reply.place },
    };
  }
  return point
    ? {
        action: "redirect_pickup_point",
        reason: "pickup_redirect",
        pickup_point_id: point.id,
      }
    : { action: "escalate", reason: "pickup_unavailable" };
}

function hold(
  records: DisruptionRecord[],
  order: Order,
  context: PlaybookContext,
  danger: boolean,
): Decision {
  const { now, latest_reply, last_question_at, config } = context;
  const original =
    "original_promise_date" in context &&
    typeof context.original_promise_date === "string"
      ? context.original_promise_date
      : order.promise_date;
  const elapsed = (at: string) => now.getTime() - Date.parse(at);
  const answered =
    latest_reply &&
    (latest_reply.intent === "still_here" ||
      latest_reply.intent === "relocated") &&
    elapsed(latest_reply.at) < config.promise.danger_answer_hours * hourMs;
  const questionOpen =
    last_question_at !== null &&
    elapsed(last_question_at) < config.promise.buyer_reply_hours * hourMs;
  const waiting = !danger && (last_question_at === null || questionOpen);
  const ask = danger ? !answered && !questionOpen : last_question_at === null;
  return {
    action: "hold_at_hub",
    reason: danger
      ? "danger_hold"
      : waiting
        ? "awaiting_buyer"
        : "buyer_timeout",
    status: waiting ? "awaiting_buyer" : "held",
    promise_date: holdPromise(original, records, config.promise).date,
    needs_buyer_reply: ask,
    ...(ask && { message_template_id: "ask_still_here" }),
  };
}

function decide(
  order: Order,
  records: DisruptionRecord[],
  context: PlaybookContext,
  level: Proposal["level"],
): Decision | null {
  if (level === "danger") return hold(records, order, context, true);
  if (level === "warning") {
    const redirect = relocation(order, context);
    if (redirect) return redirect;
    if (context.latest_reply?.intent === "still_here") {
      return { action: "deliver_as_normal", reason: "buyer_still_here" };
    }
    return hold(records, order, context, false);
  }
  if (order.status === "held" || order.status === "awaiting_buyer") {
    return (
      relocation(order, context) ?? {
        action: "deliver_as_normal",
        reason: "release",
      }
    );
  }
  return level === "watch"
    ? { action: "deliver_as_normal", reason: "watch" }
    : null;
}

export function floodRules(
  policy: PlaybookMeta,
  order: Order,
  records: DisruptionRecord[],
  context: PlaybookContext,
): Proposal | null {
  const ownRecords = records.filter(({ type }) =>
    policy.disruption_types.includes(type),
  );
  const level = highestLevel(ownRecords);
  const result = decide(order, records, context, level);
  if (!result) return null;
  const { reason, ...decision } = result;
  return {
    order_id: order.id,
    disruption_ids: ownRecords.map(({ id }) => id),
    needs_buyer_reply: false,
    playbook_id: policy.id,
    playbook_version: policy.version,
    level,
    ...decision,
    reason_code: `${policy.id}_${reason}`,
    reason_ms: ms[reason],
    reason_en: en[reason],
  };
}

export function propose(
  order: Order,
  records: DisruptionRecord[],
  context: PlaybookContext,
): Proposal | null {
  return floodRules(meta, order, records, context);
}
