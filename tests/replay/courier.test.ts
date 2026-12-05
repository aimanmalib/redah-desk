import { expect, it } from "vitest";
import config from "../../config/sim.json";
import { attemptFails, seededDraw } from "../../src/replay/courier";

it("uses the configured thresholds and a deterministic draw per parcel and hour", () => {
  const draw = seededDraw(42, "o-0001", "2026-11-17T07:14:00Z", "attempt");
  expect(draw).toBeGreaterThanOrEqual(0);
  expect(draw).toBeLessThan(1);
  expect(draw).toBe(
    seededDraw(42, "o-0001", "2026-11-17T07:14:00Z", "attempt"),
  );
  expect(
    attemptFails(
      config,
      "danger",
      false,
      config.failure_probability.danger / 2,
    ),
  ).toBe(true);
  expect(
    attemptFails(config, "watch", false, config.failure_probability.normal),
  ).toBe(false);
  expect(attemptFails(config, "danger", true, 0)).toBe(false);
});
