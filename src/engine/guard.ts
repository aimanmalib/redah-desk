import thresholds from "../../config/thresholds.json";
import type {
  DisruptionRecord,
  GuardResult,
  Order,
  PlaybookContext,
  Proposal,
} from "../lib/types";
import { actionEnum } from "../playbooks/types";
import { addDays, isDate } from "./calendar";
import { holdPromise } from "./promise";
import { highestLevel } from "./records";

function refuse(reason: string): GuardResult {
  return { ok: false, reason, fallback: "escalate" };
}

function validRedirect(
  proposal: Proposal,
  order: Order,
  context: PlaybookContext,
): boolean {
  const { action, pickup_point_id, new_address } = proposal;
  const { pickup_point, latest_reply } = context;
  const { district, state } = order.address;
  if (action === "redirect_pickup_point") {
    return Boolean(
      pickup_point &&
      pickup_point.id === pickup_point_id &&
      pickup_point.district === district &&
      pickup_point.state === state,
    );
  }
  if (action === "redirect_new_address") {
    return Boolean(
      new_address &&
      latest_reply?.intent === "relocated" &&
      !latest_reply.evacuation_centre &&
      latest_reply.district === district &&
      latest_reply.place?.trim() &&
      latest_reply.place === new_address.line &&
      new_address.district === district &&
      new_address.state === state,
    );
  }
  return true;
}

export function guard(
  proposal: Proposal,
  order: Order,
  records: DisruptionRecord[],
  context: PlaybookContext,
  dailyActions: number,
  originalPromise = order.promise_date,
): GuardResult {
  if (!actionEnum.safeParse(proposal.action).success)
    return refuse("action_not_allowed");
  if (proposal.order_id !== order.id) return refuse("order_mismatch");
  const level = highestLevel(records);
  if (
    level === "danger" &&
    [
      "deliver_as_normal",
      "redirect_pickup_point",
      "redirect_new_address",
    ].includes(proposal.action)
  ) {
    return refuse("destination_danger");
  }
  if (proposal.action === "hold_at_hub") {
    const { date, withinLimit } = holdPromise(
      originalPromise,
      records,
      context.config.promise,
    );
    const proposed = proposal.promise_date;
    if (
      !withinLimit ||
      !proposed ||
      !isDate(proposed) ||
      proposed > addDays(originalPromise, context.config.promise.max_hold_days)
    )
      return refuse("promise_limit");
    if (proposed < date) return refuse("promise_too_early");
  }
  if (!validRedirect(proposal, order, context))
    return refuse("redirect_unconfirmed");
  if (dailyActions >= context.config.actions.max_actions_per_order_per_day)
    return refuse("daily_action_limit");
  const highest = records.filter((record) => record.level === level);
  if (new Set(highest.map(({ type }) => type)).size > 1) {
    const claimed = highest.filter(({ id }) =>
      proposal.disruption_ids.includes(id),
    );
    if (
      !claimed.some(
        ({ confidence }) => confidence >= thresholds.conflict_min_confidence,
      )
    ) {
      return refuse("conflict_low_confidence");
    }
  }
  return { ok: true };
}
