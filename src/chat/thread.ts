import { randomUUID } from "node:crypto";
import ms from "../../locales/ms/common.json";
import engineEn from "../../locales/en/engine.json";
import engineMs from "../../locales/ms/engine.json";
import { points } from "../../config/pickup-points.json";
import type { Db } from "../db";
import { storeMessage } from "../engine/apply";
import { engineInChild } from "../engine/child";
import type { decideOrder } from "../engine/loop";
import { now } from "../lib/clock";
import type { DisruptionRecord, Message, Order } from "../lib/types";
import { orderById } from "../orders/queries";
import { classifyReply, locationNeedsReview, unclearReply } from "./classifier";
import { escalateReply } from "./escalation";
import { openQuestion, repeatedUnclear, timedOutOrders } from "./questions";
import { renderStoredTemplate, templateFields } from "./templates";

type StoredMessage = Omit<Message, "evacuation_centre" | "template_vars"> & {
  evacuation_centre: number | null;
  template_vars: string | null;
  disruption_type: DisruptionRecord["type"] | null;
};

const storedMalayDisruptions = new Set(
  Object.entries(engineMs)
    .filter(([key]) => key.startsWith("engine.disruption."))
    .map(([, label]) => label),
);

export function threadFor(db: Db, orderId: string): Message[] {
  return db
    .prepare<[string], StoredMessage>(
      `
      SELECT m.*, (
        SELECT r.type
        FROM json_each(a.disruption_ids) AS evidence
        JOIN disruption_records r ON r.id = evidence.value
        ORDER BY evidence.key
        LIMIT 1
      ) AS disruption_type
      FROM messages m
      LEFT JOIN audit_entries a ON m.locale = 'ms' AND a.rowid = (
        SELECT entry.rowid FROM audit_entries entry
        WHERE entry.order_id = m.order_id AND (
          entry.message_id = m.id OR (
            m.template_id = 'confirm_hold' AND entry.at = m.at
            AND entry.message_id = (
              SELECT reply.id FROM messages reply
              WHERE reply.order_id = m.order_id AND reply.direction = 'in'
                AND reply.rowid < m.rowid
              ORDER BY reply.rowid DESC LIMIT 1
            )
          )
        )
        ORDER BY entry.rowid DESC LIMIT 1
      )
      WHERE m.order_id = ? ORDER BY m.rowid
      `,
    )
    .all(orderId)
    .map(({ disruption_type, ...row }) => {
      const fields = row.template_vars
        ? (JSON.parse(row.template_vars) as Message["template_vars"])
        : null;
      if (
        fields?.disruption &&
        disruption_type &&
        !storedMalayDisruptions.has(fields.disruption)
      ) {
        fields.disruption = ms[`type.${disruption_type}`].toLowerCase();
      }
      return {
        ...row,
        evacuation_centre:
          row.evacuation_centre === null
            ? null
            : Boolean(row.evacuation_centre),
        template_vars: fields,
      };
    });
}

export function renderMessage(message: Message): string {
  if (!message.template_id) return message.text ?? message.transcript ?? "";
  return renderStoredTemplate(
    message.template_id,
    message.locale,
    message.template_vars ?? {},
  );
}

interface ReplyExtra {
  kind: "voice" | "call";
  audioPath?: string;
  transcript: string | null;
  reason?: string;
}

function storeReply(db: Db, message: Message) {
  db.prepare(
    `
    INSERT INTO messages (
      id, order_id, direction, locale, at, text, intent, place, evacuation_centre,
      district, classifier_reason, kind, audio_path, transcript
    ) VALUES (
      @id, @order_id, @direction, @locale, @at, @text, @intent, @place, @evacuation_centre,
      @district, @classifier_reason, @kind, @audio_path, @transcript
    )
  `,
  ).run({ ...message, evacuation_centre: Number(message.evacuation_centre) });
}

type Decision = NonNullable<Awaited<ReturnType<typeof decideOrder>>>;

function localEngine() {
  return import(/* turbopackIgnore: true */ "../engine/loop");
}

function confirmationDisruption(
  db: Db,
  evidenceIds: string[],
  locale: Message["locale"],
): string {
  const evidence = db
    .prepare<[string], { type: DisruptionRecord["type"] }>(
      `SELECT r.type
       FROM json_each(?) AS evidence
       JOIN disruption_records r ON r.id = evidence.value
       ORDER BY evidence.key LIMIT 1`,
    )
    .get(JSON.stringify(evidenceIds));
  const labels = locale === "ms" ? engineMs : engineEn;
  return labels[`engine.disruption.${evidence?.type ?? "other"}`];
}

function confirm(db: Db, order: Order, reply: Message, decision: Decision) {
  const { action, proposal } = decision;
  const updated = orderById(db, order.id);
  if (!updated) return;
  const place =
    action === "redirect_pickup_point"
      ? points.find(({ id }) => id === proposal.pickup_point_id)?.name
      : proposal.new_address?.line;
  const template = {
    deliver_as_normal: "confirm_deliver",
    hold_at_hub: "confirm_hold",
    redirect_pickup_point: "confirm_redirect",
    redirect_new_address: "confirm_redirect",
    escalate: null,
  }[action];
  const audit = db
    .prepare<
      [string],
      { rowid: number; at: string; message_id: string | null }
    >(
      "SELECT rowid, at, message_id FROM audit_entries WHERE order_id = ? ORDER BY rowid DESC LIMIT 1",
    )
    .get(order.id);
  if (audit && !audit.message_id) {
    db.prepare("UPDATE audit_entries SET message_id = ? WHERE rowid = ?").run(
      reply.id,
      audit.rowid,
    );
  }
  if (!template) return;
  storeMessage(db, {
    id: randomUUID(),
    order_id: order.id,
    direction: "out",
    locale: reply.locale,
    at: audit?.at ?? now().toISOString(),
    template_id: template,
    template_vars: {
      ...templateFields(updated),
      ...(template === "confirm_hold" && {
        disruption: confirmationDisruption(
          db,
          proposal.disruption_ids,
          reply.locale,
        ),
      }),
      ...(place && { new_place: place }),
    },
  });
}

export class UnknownOrderError extends Error {}

function saveClassifiedReply(
  db: Db,
  orderId: string,
  text: string | null,
  classification: Awaited<ReturnType<typeof classifyReply>>,
  extra?: ReplyExtra,
) {
  return db
    .transaction(() => {
      const order = orderById(db, orderId);
      if (!order) throw new UnknownOrderError(orderId);
      const time = now();
      const question = openQuestion(db, order, time);
      const { reason, ...fields } = classification;
      const reply: Message = {
        ...fields,
        id: randomUUID(),
        order_id: orderId,
        direction: "in",
        locale: order.buyer_lang,
        at: time.toISOString(),
        template_id: null,
        text: extra ? null : text,
        kind: extra?.kind ?? "text",
        audio_path: extra?.audioPath ?? null,
        transcript: extra?.transcript ?? null,
        classifier_reason: reason ?? extra?.reason ?? null,
      };
      storeReply(db, reply);
      const { intent } = classification;
      const terminal = ["delivered", "failed", "escalated"].includes(
        order.status,
      );
      const handoff =
        intent === "complaint_or_money"
          ? intent
          : reason === locationNeedsReview ||
              (intent === "unclear" &&
                question !== null &&
                repeatedUnclear(db, orderId, question))
            ? "unclear"
            : null;
      if (handoff && !terminal) escalateReply(db, order, reply, handoff);
      return {
        reply,
        shouldDecide: question !== null && !handoff && !terminal,
      };
    })
    .immediate();
}

async function processReply(
  db: Db,
  orderId: string,
  text: string | null,
  extra?: ReplyExtra,
): Promise<string> {
  const original = orderById(db, orderId);
  if (!original) throw new UnknownOrderError(orderId);
  const classification =
    text === null
      ? { ...unclearReply, reason: extra?.reason }
      : await classifyReply(text, original.address);
  const { reply, shouldDecide } = saveClassifiedReply(
    db,
    orderId,
    text,
    classification,
    extra,
  );

  if (shouldDecide) {
    // HTTP callers use the separate tsx process so newly compiled playbooks are visible.
    const decision =
      process.env.NEXT_RUNTIME === "nodejs"
        ? (await engineInChild(["decide", orderId])).decisions[0]
        : await (await localEngine()).decideOrder(db, orderId);
    if (decision && reply.intent !== "unclear") {
      db.transaction(() => confirm(db, original, reply, decision)).immediate();
    }
  }
  return reply.id;
}

const pending = new Map<string | Db, Map<string, Promise<string>>>();

export async function handleReply(
  db: Db,
  orderId: string,
  text: string | null,
  extra?: ReplyExtra,
): Promise<string> {
  const key = db.memory ? db : db.name;
  const queue = pending.get(key) ?? new Map<string, Promise<string>>();
  pending.set(key, queue);
  const previous = queue.get(orderId);
  const work = (async () => {
    await previous?.catch(() => undefined);
    return processReply(db, orderId, text, extra);
  })();
  queue.set(orderId, work);
  try {
    return await work;
  } finally {
    if (queue.get(orderId) === work) queue.delete(orderId);
    if (queue.size === 0) pending.delete(key);
  }
}

export async function timeouts(db: Db) {
  const ids = timedOutOrders(db, now());
  return ids.length ? (await localEngine()).decideOrders(db, ids) : [];
}
