import actions from "../../config/actions.json";
import promise from "../../config/promise.json";
import { points } from "../../config/pickup-points.json";
import type { Db } from "../db";
import { statement } from "./statements";
import type { ClassifiedReply, Order, PlaybookContext } from "../lib/types";

type StoredReply = Omit<ClassifiedReply, "evacuation_centre"> & {
  id: string;
  at: string;
  rowid: number;
  evacuation_centre: number | null;
};

export function decisionContext(
  db: Db,
  order: Order,
  now: Date,
  since: number,
) {
  const latest = statement(
    db,
    `
    SELECT rowid, id, at, intent, place, evacuation_centre, district FROM messages
    WHERE order_id = ? AND direction = 'in' AND intent IS NOT NULL
    ORDER BY rowid DESC LIMIT 1
  `,
  ).get(order.id) as StoredReply | undefined;
  const lastQuestion = statement(
    db,
    `
    SELECT at, rowid FROM messages
    WHERE order_id = ? AND direction = 'out' AND template_id = 'ask_still_here'
    ORDER BY rowid DESC LIMIT 1
  `,
  ).get(order.id) as { at: string; rowid: number } | undefined;
  const reply =
    latest && (!lastQuestion || latest.rowid > lastQuestion.rowid)
      ? latest
      : null;
  const pickupPoint = points.find(
    ({ district, state }) =>
      district === order.address.district && state === order.address.state,
  );
  const context: PlaybookContext = {
    now,
    latest_reply: reply && {
      intent: reply.intent,
      place: reply.place,
      district: reply.district,
      at: reply.at,
      evacuation_centre: Boolean(reply.evacuation_centre),
    },
    last_question_at:
      lastQuestion && Date.parse(lastQuestion.at) >= since
        ? lastQuestion.at
        : null,
    pickup_point: pickupPoint ?? null,
    config: { actions, promise },
  };
  return { context, replyId: latest?.id ?? null };
}
