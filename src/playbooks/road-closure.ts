import { holdPromise } from "../engine/promise";
import { highestLevel } from "../engine/records";
import type {
  DisruptionRecord,
  Order,
  PlaybookContext,
  PlaybookMeta,
  Proposal,
} from "../lib/types";

export const meta: PlaybookMeta = {
  id: "road-closure",
  version: 1,
  disruption_types: ["road_closure"],
  citations: [
    "ba4dbe83c11711c1f18b550b9117bd364b301d852e98e31f8bf55e40c7150da5",
  ],
  description_ms:
    "Tahan bungkusan di hab semasa penutupan jalan menjejaskan daerah penghantaran.",
  description_en:
    "Hold parcels at the hub while a road closure affects the destination district.",
};

export function propose(
  order: Order,
  records: DisruptionRecord[],
  context: PlaybookContext,
): Proposal | null {
  const time = context.now.getTime();
  const state = order.address.state.toUpperCase();
  const active = records.filter(
    (record) =>
      record.district === order.address.district &&
      record.state?.toUpperCase() === state &&
      (record.status === undefined || record.status === "active") &&
      Date.parse(record.starts_at) <= time &&
      time < Date.parse(record.expires_at),
  );
  const closures = active.filter((record) => record.type === "road_closure");
  if (closures.length === 0) return null;

  const original =
    "original_promise_date" in context &&
    typeof context.original_promise_date === "string"
      ? context.original_promise_date
      : order.promise_date;
  const { date, withinLimit } = holdPromise(
    original,
    active,
    context.config.promise,
  );
  const promiseDate = date > order.promise_date ? date : order.promise_date;

  return {
    order_id: order.id,
    disruption_ids: closures.map(({ id }) => id),
    action: "hold_at_hub",
    reason_code: "road_closure_hold",
    reason_ms: "Penutupan jalan menjejaskan daerah penghantaran.",
    reason_en: "A road closure affects the destination district.",
    promise_date: promiseDate,
    needs_buyer_reply: false,
    playbook_id: meta.id,
    playbook_version: meta.version,
    status: "held",
    level: highestLevel(closures),
    ...(withinLimit &&
      promiseDate > order.promise_date && {
        message_template_id: "new_promise_date",
      }),
  };
}
