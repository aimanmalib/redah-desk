import { readFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Db } from "../db";
import { storeMessage } from "../engine/apply";
import { hourMs } from "../engine/calendar";
import { decideOrders } from "../engine/loop";
import type { ClassifiedReply, Level, Order } from "../lib/types";
import { getModel, type Model } from "../lib/model";
import promise from "../../config/promise.json";
import { seededDraw, type Courier } from "./courier";

const replySchema = z.object({
  intent: z.enum(["still_here", "relocated", "unclear", "complaint_or_money"]),
  place: z.string().nullable(),
  evacuation_centre: z.boolean(),
  district: z.string().nullable(),
}) satisfies z.ZodType<ClassifiedReply>;

export function recordedClassifier(): Model {
  const previous = process.env.REDAH_FAKE_MODEL;
  process.env.REDAH_FAKE_MODEL = "1";
  try {
    return getModel();
  } finally {
    if (previous === undefined) delete process.env.REDAH_FAKE_MODEL;
    else process.env.REDAH_FAKE_MODEL = previous;
  }
}

interface ReplyInput {
  order: Order;
  level: Level | undefined;
  questionAt: string;
  at: string;
  seed: number;
  courier: Courier;
  classifier: Model;
}

async function insertReply(db: Db, input: ReplyInput): Promise<boolean> {
  const { order, level, questionAt, at, seed, courier, classifier } = input;
  const elapsed = Date.parse(at) - Date.parse(questionAt);
  if (elapsed < 0 || elapsed >= promise.buyer_reply_hours * hourMs)
    return false;
  if (
    seededDraw(seed, order.id, questionAt, "reply") >=
    courier.buyer_reply_probability
  ) {
    return false;
  }
  const relocated =
    level === "danger" &&
    seededDraw(seed, order.id, questionAt, "relocate") <
      courier.buyer_relocated_probability;
  const name = relocated
    ? `relocated-${order.buyer_lang}-pps.txt`
    : `still_here-${order.buyer_lang}-1.txt`;
  const text = readFileSync(
    join(process.cwd(), "data", "fixtures", "replies", name),
    "utf8",
  ).trim();
  const reply = await classifier.classify(replySchema, text);
  db.prepare(
    `
    INSERT INTO messages (
      id, order_id, direction, locale, at, text, intent, place, evacuation_centre, district
    ) VALUES (?, ?, 'in', ?, ?, ?, ?, ?, ?, ?)
  `,
  ).run(
    randomUUID(),
    order.id,
    order.buyer_lang,
    at,
    text,
    reply.intent,
    reply.place,
    Number(reply.evacuation_centre),
    reply.district,
  );
  return true;
}

export async function replyToQuestions(
  db: Db,
  decisions: Awaited<ReturnType<typeof decideOrders>>,
  orders: Map<string, Order>,
  input: Pick<ReplyInput, "at" | "seed" | "courier" | "classifier">,
  options: NonNullable<Parameters<typeof decideOrders>[2]>,
): Promise<void> {
  const ids = [];
  for (const { orderId, proposal, guardResult } of decisions) {
    const order = orders.get(orderId)!;
    const template =
      proposal.message_template_id ??
      (proposal.needs_buyer_reply ? "ask_still_here" : undefined);
    if (!guardResult.ok || template !== "ask_still_here") continue;
    const replied = await insertReply(db, {
      ...input,
      order,
      level: proposal.level,
      questionAt: input.at,
    });
    if (replied) ids.push(orderId);
  }
  if (!ids.length) return;
  const outcomes = await decideOrders(db, ids, options);
  for (const { orderId, action } of outcomes) {
    if (action === "escalate") continue;
    const order = orders.get(orderId)!;
    const template =
      action === "hold_at_hub"
        ? "confirm_hold"
        : action === "deliver_as_normal"
          ? "confirm_deliver"
          : "confirm_redirect";
    storeMessage(db, {
      id: randomUUID(),
      order_id: orderId,
      direction: "out",
      locale: order.buyer_lang,
      at: input.at,
      template_id: template,
    });
  }
}
