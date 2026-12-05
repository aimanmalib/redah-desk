import { expect, test } from "vitest";
import thresholds from "../../config/thresholds.json";
import { guard } from "../../src/engine/guard";
import type { Action } from "../../src/lib/types";
import { context, order, proposal, record, relocated } from "./fixtures";

test.each([
  "deliver_as_normal",
  "redirect_pickup_point",
  "redirect_new_address",
] as const)("rejects %s at danger", (action) => {
  expect(guard({ ...proposal, action }, order, [record], context, 0)).toEqual({
    ok: false,
    reason: "destination_danger",
    fallback: "escalate",
  });
});

test("rejects money and unknown actions, overlong holds and excess daily actions", () => {
  for (const action of ["refund", "cancel", "compensate", "unknown"]) {
    expect(
      guard(
        { ...proposal, action: action as Action },
        order,
        [record],
        context,
        0,
      ).ok,
    ).toBe(false);
  }
  expect(
    guard(
      { ...proposal, promise_date: "2026-12-01" },
      order,
      [record],
      context,
      0,
    ).ok,
  ).toBe(false);
  expect(
    guard(
      proposal,
      order,
      [record],
      context,
      context.config.actions.max_actions_per_order_per_day,
    ).ok,
  ).toBe(false);
});

test("requires a matching configured pickup point or the actual confirmed address", () => {
  const pickup = {
    ...proposal,
    action: "redirect_pickup_point" as const,
    pickup_point_id: context.pickup_point?.id,
  };
  expect(
    guard(pickup, order, [], { ...context, pickup_point: null }, 0).ok,
  ).toBe(false);
  expect(guard(pickup, order, [], context, 0).ok).toBe(true);
  const redirect = {
    ...proposal,
    action: "redirect_new_address" as const,
    new_address: { ...order.address, line: "New place" },
  };
  const latest_reply = {
    ...relocated,
    evacuation_centre: false,
    place: "New place",
  };
  expect(guard(redirect, order, [], context, 0).ok).toBe(false);
  expect(guard(redirect, order, [], { ...context, latest_reply }, 0).ok).toBe(
    true,
  );
  expect(
    guard(
      redirect,
      order,
      [],
      {
        ...context,
        latest_reply: { ...latest_reply, place: "Different place" },
      },
      0,
    ).ok,
  ).toBe(false);
});

test("only different types at the highest level trigger the confidence requirement", () => {
  const low = { ...record, confidence: thresholds.conflict_min_confidence / 2 };
  const storm = { ...low, id: "storm", type: "storm" as const };
  expect(
    guard(proposal, order, [low, { ...storm, level: "watch" }], context, 0).ok,
  ).toBe(true);
  expect(guard(proposal, order, [low, storm], context, 0).ok).toBe(false);
  expect(
    guard(
      proposal,
      order,
      [{ ...low, confidence: thresholds.conflict_min_confidence }, storm],
      context,
      0,
    ).ok,
  ).toBe(true);
});
