import { expect, test } from "vitest";
import { propose } from "../../src/playbooks/flood";
import { at, context, order, record, relocated } from "../engine/fixtures";

const warning = { ...record, level: "warning" as const };
const watch = { ...record, level: "watch" as const };

test("danger holds and asks once unless recently answered", () => {
  expect(propose(order, [watch, record], context)).toMatchObject({
    action: "hold_at_hub",
    status: "held",
    promise_date: "2026-11-18",
    message_template_id: "ask_still_here",
  });
  for (const intent of ["still_here", "relocated"] as const) {
    const result = propose(order, [record], {
      ...context,
      latest_reply: { ...relocated, intent },
    });
    expect(result).toMatchObject({ action: "hold_at_hub", status: "held" });
    expect(result?.message_template_id).toBeUndefined();
  }
  expect(
    propose(order, [record], { ...context, last_question_at: at })
      ?.message_template_id,
  ).toBeUndefined();
});

test("warning asks, waits, times out, or delivers on a still-here reply", () => {
  expect(propose(order, [warning], context)).toMatchObject({
    action: "hold_at_hub",
    status: "awaiting_buyer",
    promise_date: "2026-11-18",
    message_template_id: "ask_still_here",
  });
  const waiting = propose(order, [warning], {
    ...context,
    last_question_at: at,
  });
  expect(waiting?.status).toBe("awaiting_buyer");
  expect(waiting?.message_template_id).toBeUndefined();
  const deadline = new Date(
    context.now.getTime() +
      context.config.promise.buyer_reply_hours * 3_600_000,
  );
  expect(
    propose(order, [warning], {
      ...context,
      now: deadline,
      last_question_at: at,
    })?.status,
  ).toBe("held");
  expect(
    propose(order, [warning], {
      ...context,
      latest_reply: { ...relocated, intent: "still_here" },
    })?.action,
  ).toBe("deliver_as_normal");
});

test("uses pickup for centres or other districts, or a confirmed local address", () => {
  for (const district of [null, "Another district"]) {
    expect(
      propose(order, [warning], {
        ...context,
        latest_reply: { ...relocated, district, evacuation_centre: false },
      })?.action,
    ).toBe("redirect_pickup_point");
  }
  expect(
    propose(order, [warning], { ...context, latest_reply: relocated }),
  ).toMatchObject({
    action: "redirect_pickup_point",
    pickup_point_id: context.pickup_point?.id,
  });
  expect(
    propose(order, [warning], {
      ...context,
      latest_reply: relocated,
      pickup_point: null,
    })?.action,
  ).toBe("escalate");
  expect(
    propose(order, [warning], {
      ...context,
      latest_reply: { ...relocated, evacuation_centre: false },
    }),
  ).toMatchObject({
    action: "redirect_new_address",
    new_address: { line: relocated.place, district: relocated.district },
  });
});

test("watches silently and releases a hold when the warning clears", () => {
  const watched = propose(order, [watch], context);
  expect(watched).toMatchObject({
    action: "deliver_as_normal",
    level: "watch",
  });
  expect(watched?.message_template_id).toBeUndefined();
  expect(propose(order, [], context)).toBeNull();
  const held = { ...order, status: "held" as const };
  expect(
    propose(held, [watch], { ...context, latest_reply: relocated })?.action,
  ).toBe("redirect_pickup_point");
  expect(propose(held, [], context)?.action).toBe("deliver_as_normal");
});
