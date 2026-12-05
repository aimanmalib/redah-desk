import { renderStoredTemplate } from "../chat/templates";
import { handleReply, threadFor } from "../chat/thread";
import type { Db } from "../db";
import { getDictionary, t, type Locale } from "../lib/i18n";
import type { DisruptionType, Message } from "../lib/types";
import { orderById } from "../orders/queries";

function holdDisruption(
  db: Db,
  replyId: string,
  confirmation: Message,
  locale: Locale,
): string {
  const labels = getDictionary(locale);
  const messageLabels =
    confirmation.locale === locale
      ? labels
      : getDictionary(confirmation.locale);
  const stored = confirmation.template_vars?.disruption;
  const storedKey = Object.keys(labels).find(
    (key) =>
      key.startsWith("engine.disruption.") && messageLabels[key] === stored,
  );
  if (storedKey) return labels[storedKey];

  // Older chat confirmations store the proposal reason in this field.
  const evidence = db
    .prepare<[string], { type: DisruptionType }>(
      `SELECT record.type
       FROM audit_entries AS audit
       JOIN json_each(audit.disruption_ids) AS evidence
       JOIN disruption_records AS record ON record.id = evidence.value
       WHERE audit.message_id = ?
       ORDER BY evidence.key LIMIT 1`,
    )
    .get(replyId);
  return labels[`engine.disruption.${evidence?.type ?? "other"}`];
}

export async function answerCall(
  db: Db,
  orderId: string,
  locale: Locale,
  input: { heard?: string; answer?: string },
) {
  const text = input.heard?.trim() || input.answer?.trim() || "";
  const replyId = await handleReply(db, orderId, text || null, {
    kind: "call",
    transcript: text,
  });
  const thread = threadFor(db, orderId);
  const index = thread.findIndex(({ id }) => id === replyId);
  const intent = thread[index].intent;
  const status = orderById(db, orderId)?.status;
  const nextReply = thread.findIndex(
    ({ direction }, row) => row > index && direction === "in",
  );
  const confirmation = thread
    .slice(index + 1, nextReply === -1 ? undefined : nextReply)
    .find(({ template_id }) => template_id?.startsWith("confirm_"));
  if (status === "escalated") {
    return { say: t("call.say.person", locale), intent, status, done: true };
  }
  if (intent === "unclear") {
    return { say: t("call.say.unclear", locale), intent, status, done: false };
  }
  const say = confirmation?.template_id
    ? renderStoredTemplate(confirmation.template_id, locale, {
        ...confirmation.template_vars,
        ...(confirmation.template_id === "confirm_hold" && {
          disruption: holdDisruption(db, replyId, confirmation, locale),
        }),
      })
    : t(status ? `status.${status}` : "call.ended", locale);
  return { say, intent, status, done: true };
}
