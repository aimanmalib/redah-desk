export const source = `import { holdPromise } from "../engine/promise";
import type { Playbook } from "../lib/types";

export const meta = {
  id: "road-closure",
  version: 1,
  disruption_types: ["road_closure"],
  citations: ["bulletin-landslide"],
  description_ms: "Tahan bungkusan di hab semasa penutupan jalan.",
  description_en: "Hold parcels at the hub during road closures.",
} satisfies Playbook["meta"];

export const propose: Playbook["propose"] = (order, records, context) => {
  const active = records.filter((record) =>
    record.type === "road_closure" && record.district === order.address.district
    && record.state === order.address.state && Date.parse(record.expires_at) > context.now.getTime()
    && record.status !== "needs_review" && record.status !== "expired");
  if (!active.length) return null;

  const baseline =
    "original_promise_date" in context && typeof context.original_promise_date === "string"
      ? context.original_promise_date
      : order.promise_date;
  const { date, withinLimit } = holdPromise(baseline, records, context.config.promise);
  return {
    order_id: order.id,
    disruption_ids: active.map((record) => record.id),
    action: withinLimit ? "hold_at_hub" : "escalate",
    reason_code: "road_closure",
    reason_ms: "Jalan ditutup.",
    reason_en: "Road closed.",
    playbook_id: meta.id,
    playbook_version: meta.version,
    needs_buyer_reply: false,
    ...(withinLimit ? {
      status: "held",
      promise_date: date,
      ...(date > order.promise_date ? { message_template_id: "new_promise_date" } : {}),
    } : {}),
  };
};
`;

export const tests = `import { expect, it } from "vitest";
import { propose } from "../../src/playbooks/road-closure";
import type { DisruptionRecord, Order } from "../../src/lib/types";
import promise from "../../config/promise.json";
import actions from "../../config/actions.json";

const order = {
  id: "order",
  address: { district: "Jeli", state: "Kelantan" },
  promise_date: "2026-11-19",
} as Order;
const record = {
  id: "record",
  type: "road_closure",
  district: "Jeli",
  state: "Kelantan",
  expires_at: "2026-11-19T00:00:00.000Z",
} as DisruptionRecord;
const context = {
  now: new Date("2026-11-18T00:00:00.000Z"),
  latest_reply: null,
  last_question_at: null,
  pickup_point: null,
  config: { promise: { ...promise, handling_days: 1, max_hold_days: 5 }, actions },
};

it("holds affected orders and informs buyers only when the promise moves", () => {
  expect(propose(order, [record], context)).toMatchObject({
    action: "hold_at_hub",
    promise_date: "2026-11-20",
    message_template_id: "new_promise_date",
    needs_buyer_reply: false,
  });
  expect(propose({ ...order, promise_date: "2026-11-21" }, [record], context)?.message_template_id).toBeUndefined();
});

it("ignores expired and out-of-district records and escalates beyond the cap", () => {
  expect(propose(order, [{ ...record, district: "Kuala Krai" }], context)).toBeNull();
  expect(propose(order, [record], { ...context, now: new Date(record.expires_at) })).toBeNull();
  expect(propose(order, [{ ...record, expires_at: "2026-11-30T00:00:00.000Z" }], context)?.action).toBe("escalate");
});
`;
