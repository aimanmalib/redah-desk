import actions from "../../config/actions.json";
import promise from "../../config/promise.json";
import { points } from "../../config/pickup-points.json";
import type { Db } from "../db";
import { hourMs } from "./calendar";
import { statement } from "./statements";
import type { ClassifiedReply, Order, PlaybookContext } from "../lib/types";

type StoredReply = Omit<ClassifiedReply, "evacuation_centre"> & {
  id: string;
  at: string;
  evacuation_centre: number | null;
};

export function decisionContext(
  db: Db,
  order: Order,
  now: Date,
  since: number,
) {
  const lastQuestion = statement(
    db,
    `
    SELECT at, rowid FROM messages
    WHERE order_id = ? AND direction = 'out' AND template_id = 'ask_still_here'
    ORDER BY rowid DESC LIMIT 1
  `,
  ).get(order.id) as { at: string; rowid: number } | undefined;
  const reply = lastQuestion
    ? replyToQuestion(db, order.id, lastQuestion)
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
  return { context, replyId: reply?.id ?? null };
}

function replyToQuestion(
  db: Db,
  orderId: string,
  question: { at: string; rowid: number },
): StoredReply | null {
  const deadline = new Date(
    Date.parse(question.at) + promise.buyer_reply_hours * hourMs,
  ).toISOString();
  const reply = statement(
    db,
    `
    SELECT id, at, intent, place, evacuation_centre, district FROM messages
    WHERE order_id = ? AND rowid > ? AND direction = 'in' AND intent IS NOT NULL
    AND julianday(at) >= julianday(?) AND julianday(at) < julianday(?)
    ORDER BY
      CASE WHEN intent IN ('still_here', 'relocated') THEN 0 ELSE 1 END,
      CASE WHEN intent IN ('still_here', 'relocated') THEN rowid ELSE -rowid END
    LIMIT 1
  `,
  ).get(orderId, question.rowid, question.at, deadline) as
    StoredReply | undefined;
  return reply ?? null;
}
