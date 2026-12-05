import { randomUUID } from "node:crypto";
import en from "../../locales/en/engine.json";
import ms from "../../locales/ms/engine.json";
import type { Db } from "../db";
import { statement } from "./statements";
import type {
  Action,
  DisruptionType,
  Escalation,
  GuardResult,
  Message,
  Order,
  OrderStatus,
  PlaybookContext,
  Proposal,
} from "../lib/types";
import { writeAudit } from "./audit";
import type { EngineQueries } from "./queries";

type Outbound = Pick<
  Message,
  | "id"
  | "order_id"
  | "direction"
  | "locale"
  | "at"
  | "template_id"
  | "template_vars"
>;
export type Messenger = (db: Db, message: Outbound) => void;

export function storeMessage(db: Db, message: Outbound): void {
  statement(
    db,
    `
    INSERT INTO messages (id, order_id, direction, locale, at, template_id, template_vars)
    VALUES (@id, @order_id, @direction, @locale, @at, @template_id, @template_vars)
  `,
  ).run({ ...message, template_vars: JSON.stringify(message.template_vars) });
}

export function openEscalations(db: Db): Escalation[] {
  return statement(
    db,
    "SELECT * FROM escalations WHERE status = 'open' ORDER BY rowid",
  ).all() as Escalation[];
}

function orderChanges(
  action: Action,
  proposal: Proposal,
  previousStatus: OrderStatus,
) {
  switch (action) {
    case "deliver_as_normal":
      return { status: previousStatus };
    case "hold_at_hub":
      return {
        status:
          proposal.status === "awaiting_buyer"
            ? ("awaiting_buyer" as const)
            : ("held" as const),
        promise_date: proposal.promise_date ?? undefined,
      };
    case "redirect_pickup_point":
      return {
        status: "redirected" as const,
        pickup_point_id: proposal.pickup_point_id,
      };
    case "redirect_new_address":
      return {
        status: "redirected" as const,
        address: proposal.new_address,
        pickup_point_id: null,
      };
    case "escalate":
      return { status: "escalated" as const };
  }
}

function writeProposal(
  db: Db,
  proposal: Proposal,
  at: string,
  inputHash: string,
): void {
  statement(
    db,
    `
    INSERT INTO proposals (
      id, order_id, disruption_ids, action, reason_code, reason_ms, reason_en,
      promise_date, needs_buyer_reply, playbook_id, playbook_version, status, level,
      pickup_point_id, new_address, message_template_id, at, input_hash
    ) VALUES (
      @id, @order_id, @disruption_ids, @action, @reason_code, @reason_ms, @reason_en,
      @promise_date, @needs_buyer_reply, @playbook_id, @playbook_version, @status, @level,
      @pickup_point_id, @new_address, @message_template_id, @at, @input_hash
    )
  `,
  ).run({
    ...proposal,
    id: randomUUID(),
    at,
    input_hash: inputHash,
    disruption_ids: JSON.stringify(proposal.disruption_ids),
    promise_date: proposal.promise_date ?? null,
    needs_buyer_reply: Number(proposal.needs_buyer_reply),
    status: proposal.status ?? null,
    level: proposal.level ?? null,
    pickup_point_id: proposal.pickup_point_id ?? null,
    new_address: proposal.new_address
      ? JSON.stringify(proposal.new_address)
      : null,
    message_template_id: proposal.message_template_id ?? null,
  });
}

interface ApplyInput {
  order: Order;
  previousStatus: OrderStatus;
  proposal: Proposal;
  disruptionType?: DisruptionType;
  result: GuardResult;
  context: PlaybookContext;
  inputHash: string;
  fromLoop: boolean;
  updateOrder: EngineQueries["updateOrder"];
  messenger: Messenger;
}

function outboundTemplate({
  result,
  proposal,
  fromLoop,
  context,
}: ApplyInput): string | undefined {
  if (!result.ok || proposal.action === "escalate") return;
  if (
    fromLoop &&
    context.latest_reply?.intent === "relocated" &&
    (proposal.action === "redirect_pickup_point" ||
      proposal.action === "redirect_new_address")
  ) {
    return "confirm_redirect";
  }
  return (
    proposal.message_template_id ??
    (proposal.needs_buyer_reply ? "ask_still_here" : undefined)
  );
}

export function apply(db: Db, input: ApplyInput) {
  const {
    order,
    previousStatus,
    proposal,
    disruptionType = "other",
    result,
    context,
    inputHash,
    updateOrder,
    messenger,
  } = input;
  const at = context.now.toISOString();
  const action = result.ok ? proposal.action : result.fallback;
  const changes = orderChanges(action, proposal, previousStatus);
  const template = outboundTemplate(input);
  const messageId = template ? randomUUID() : null;

  updateOrder(db, order.id, changes);
  if (action === "escalate") {
    statement(
      db,
      "INSERT INTO escalations (id, order_id, created_at, reason) VALUES (?, ?, ?, ?)",
    ).run(
      randomUUID(),
      order.id,
      at,
      result.ok ? proposal.reason_code : result.reason,
    );
  }
  if (messageId && template) {
    const labels = order.buyer_lang === "ms" ? ms : en;
    const place = changes.address?.line ?? context.pickup_point?.name;
    messenger(db, {
      id: messageId,
      order_id: order.id,
      direction: "out",
      locale: order.buyer_lang,
      at,
      template_id: template,
      template_vars: {
        buyer_name: order.buyer_name,
        order_id: order.id,
        items: order.items_summary,
        district: order.address.district,
        address_line: order.address.line,
        disruption: labels[`engine.disruption.${disruptionType}`],
        promise_date: changes.promise_date ?? order.promise_date,
        ...(place && { new_place: place }),
      },
    });
  }
  writeProposal(db, proposal, at, inputHash);
  writeAudit(
    db,
    {
      id: randomUUID(),
      at,
      order_id: order.id,
      disruption_ids: proposal.disruption_ids,
      order_before: order,
      playbook_id: proposal.playbook_id,
      playbook_version: proposal.playbook_version,
      proposal,
      guard_result: result,
      action_taken: action,
      actor: "agent",
      message_id: messageId,
    },
    inputHash,
  );
  return {
    orderId: order.id,
    action,
    proposal,
    guardResult: result,
    promiseMoved: Boolean(
      changes.promise_date && changes.promise_date !== order.promise_date,
    ),
  };
}
