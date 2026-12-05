import { renderStoredTemplate } from "../chat/templates";
import { handleReply, threadFor } from "../chat/thread";
import type { Db } from "../db";
import { t, type Locale } from "../lib/i18n";
import { orderById, orderWithAudit } from "../orders/queries";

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
  const proposal =
    confirmation?.template_id === "confirm_hold"
      ? orderWithAudit(db, orderId)?.audit.findLast(
          ({ at, message_id }) =>
            message_id === replyId || at === confirmation.at,
        )?.proposal
      : undefined;
  const say = confirmation?.template_id
    ? renderStoredTemplate(confirmation.template_id, locale, {
        ...confirmation.template_vars,
        ...(proposal && {
          disruption: locale === "ms" ? proposal.reason_ms : proposal.reason_en,
        }),
      })
    : t(status ? `status.${status}` : "call.ended", locale);
  return { say, intent, status, done: true };
}
