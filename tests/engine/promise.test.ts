import { expect, test } from "vitest";
import { holdPromise } from "../../src/engine/promise";
import { context, order, record } from "./fixtures";

test("uses the latest expiry plus handling, never moving before the original date", () => {
  expect(
    holdPromise(
      order.promise_date,
      [record, { ...record, expires_at: "2026-11-18T18:00:00Z" }],
      context.config.promise,
    ),
  ).toEqual({
    date: "2026-11-20",
    withinLimit: true,
  });
  expect(holdPromise("2026-11-21", [record], context.config.promise).date).toBe(
    "2026-11-21",
  );
});

test("reports a hold beyond the cap", () => {
  expect(
    holdPromise(
      order.promise_date,
      [{ ...record, expires_at: "2026-12-01T07:00:00Z" }],
      context.config.promise,
    ).withinLimit,
  ).toBe(false);
});
