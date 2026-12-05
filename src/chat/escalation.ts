import en from "../../locales/en/chat.json";
import ms from "../../locales/ms/chat.json";
import type { Db } from "../db";
import { apply, storeMessage } from "../engine/apply";
import { decisionContext } from "../engine/context";
import { guard } from "../engine/guard";
import { dayActions } from "../engine/history";
import { highestLevel } from "../engine/records";
import { activeRecordsByDistrict } from "../signals/store";
import type { Message, Order, Proposal } from "../lib/types";
import { updateOrder } from "../orders/queries";

export function escalateReply(
  db: Db,
  order: Order,
  reply: Message,
  reason: "unclear" | "complaint_or_money",
) {
  const time = new Date(reply.at);
  const { context } = decisionContext(db, order, time, -Infinity);
  const records = (
    activeRecordsByDistrict(db, time).get(order.address.district) ?? []
  ).filter(({ state }) => state === order.address.state);
  const key = `chat.escalation.${reason}` as const;
  const proposal: Proposal = {
    action: "escalate",
    order_id: order.id,
    disruption_ids: records.map(({ id }) => id),
    needs_buyer_reply: false,
    playbook_id: "chat",
    playbook_version: 1,
    level: highestLevel(records),
    reason_code: reason,
    reason_ms: ms[key],
    reason_en: en[key],
  };
  apply(db, {
    order,
    previousStatus: order.status,
    proposal,
    result: guard(
      proposal,
      order,
      records,
      context,
      dayActions(db, order.id, time),
    ),
    context,
    inputHash: reply.id,
    fromLoop: false,
    updateOrder,
    messenger: storeMessage,
  });
  db.prepare(
    "UPDATE audit_entries SET message_id = ? WHERE order_id = ? AND input_hash = ?",
  ).run(reply.id, order.id, reply.id);
}
