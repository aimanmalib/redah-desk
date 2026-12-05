import config from "../../config/call.json";
import models from "../../config/models.json";
import { openQuestion } from "../chat/questions";
import { renderStoredTemplate } from "../chat/templates";
import { threadFor } from "../chat/thread";
import type { Db } from "../db";
import { fill } from "../desk/format";
import { now } from "../lib/clock";
import { getDictionary, type Locale } from "../lib/i18n";
import { orderById, orderWithAudit } from "../orders/queries";

export function callDetails(db: Db, id: string, lang?: string | null) {
  const order = orderById(db, id);
  const question = threadFor(db, id).findLast(
    (message) => message.template_id === "ask_still_here",
  );
  const locale =
    lang === "en" || lang === "ms" ? lang : (question?.locale ?? "ms");
  return {
    locale,
    available: !!order && openQuestion(db, order, now()) !== null,
  };
}

export function turnDetection(turn: string) {
  return turn === "server_vad"
    ? { type: "server_vad", silence_duration_ms: config.vad_silence_ms }
    : null;
}

export function buildSession(db: Db, orderId: string, locale: Locale) {
  const history = orderWithAudit(db, orderId);
  if (!history) throw new Error("Unknown order");
  const storedQuestion = threadFor(db, orderId).findLast(
    ({ template_id }) => template_id === "ask_still_here",
  );
  const audit =
    history.audit.findLast(
      ({ message_id }) => storedQuestion && storedQuestion.id === message_id,
    ) ?? history.audit.at(-1);
  const order = audit?.order_before ?? history.order;
  const proposal = audit?.proposal;
  const words = getDictionary(locale);
  const district = order.address.district;
  const hubPlace = (
    order.hub_id === "hub"
      ? order.address.state
      : order.hub_id.replace(/^hub-/, "")
  )
    .toLocaleLowerCase(locale)
    .replaceAll("-", " ")
    .replace(/\b\w/g, (letter) => letter.toLocaleUpperCase(locale));
  const level = proposal?.level ? words[`level.${proposal.level}`] : "";
  const facts = fill(words["call.facts"], {
    id: orderId,
    items: order.items_summary,
    hub: fill(words["call.hub"], { place: hubPlace }),
    district,
    level,
  });
  const question = renderStoredTemplate("ask_still_here", locale, {
    buyer_name: "",
    order_id: orderId,
    items: order.items_summary,
    district,
    disruption: level.toLocaleLowerCase(locale),
    address_line: words["call.original_address"],
  }).replace(/\s+,/, ",");
  return {
    type: "realtime",
    model: models.realtime,
    instructions: [config.instructions[locale], facts, question].join("\n\n"),
    audio: {
      input: {
        transcription: { model: config.transcribe_model },
        turn_detection: turnDetection(config.turn),
      },
      output: { voice: config.voice },
    },
    tools: [
      {
        type: "function",
        name: "record_answer",
        description: words["call.tool"],
        parameters: {
          type: "object",
          properties: { answer: { type: "string" } },
          required: ["answer"],
        },
      },
    ],
    tool_choice: "auto",
  };
}
