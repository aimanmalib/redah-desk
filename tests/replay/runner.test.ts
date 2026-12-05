import { expect, it } from "vitest";
import config from "../../config/sim.json";
import { runScenario } from "../../src/replay/runner";
import { flood, scenario, seedTwo } from "./fixture";

it("retries failed deliveries and holds affected states or districts until release", async () => {
  const result = await runScenario(scenario, {
    seed: seedTwo,
    courier: {
      ...config,
      failure_probability: { danger: 1, warning: 1, normal: 0 },
      buyer_reply_probability: 0,
    },
  });
  expect(result).toEqual([
    expect.objectContaining({
      policy: "agent",
      failed_attempts: 0,
      escalations: 1,
      late_orders: 0,
      delivered: 1,
      held_at_end: 0,
      resolved_without_human_share: 0,
      touched_share: 0.5,
    }),
    expect.objectContaining({
      policy: "deliver_anyway",
      failed_attempts: 1,
      escalations: 0,
      late_orders: 1,
      avg_days_late: 7,
      touched_share: 0.5,
    }),
    expect.objectContaining({
      policy: "hold_all",
      failed_attempts: 0,
      escalations: 0,
      late_orders: 1,
      avoided_vs_deliver_anyway: 1,
      delivered: 2,
      held_at_end: 0,
      touched_share: 0.5,
    }),
  ]);
});

it("classifies recorded replies, keeps danger holds, and redirects after release", async () => {
  const record = { ...flood, state: "SELANGOR", district: "Klang" };
  const result = await runScenario(
    {
      ...scenario,
      timeline: [
        { at: flood.starts_at, records: [record] },
        scenario.timeline[1],
      ],
    },
    {
      seed(db, seed) {
        const orders = seedTwo(db, seed);
        const [order] = orders;
        order.promise_date = "2026-11-19";
        order.address = {
          ...order.address,
          state: record.state,
          district: record.district,
        };
        db.prepare(
          "UPDATE orders SET promise_date = ?, address = ? WHERE id = ?",
        ).run(order.promise_date, JSON.stringify(order.address), order.id);
        return orders;
      },
      courier: {
        ...config,
        failure_probability: { danger: 1, warning: 1, normal: 1 },
        redirect_success_probability: 1,
        buyer_reply_probability: 1,
        buyer_relocated_probability: 1,
      },
    },
  );
  expect(result[0]).toMatchObject({
    failed_attempts: 2,
    escalations: 0,
    messages_sent: 3,
    replies_handled: 1,
    model_calls: 1,
  });
});

it.each(["danger", "warning"] as const)(
  "counts deliveries and parcels still held at the end of a %s window",
  async (level) => {
    const record = { ...flood, level, expires_at: "2026-11-17T09:14:00Z" };
    const result = await runScenario(
      {
        ...scenario,
        timeline: scenario.timeline.map(({ at }) => ({ at, records: [record] })),
      },
      {
        seed(db, seed) {
          const orders = seedTwo(db, seed);
          const [affected] = orders;
          affected.promise_date = "2026-11-18";
          db.prepare("UPDATE orders SET promise_date = ? WHERE id = ?").run(
            affected.promise_date,
            affected.id,
          );
          return orders;
        },
        courier: {
          ...config,
          failure_probability: { danger: 1, warning: 1, normal: 0 },
          buyer_reply_probability: 0,
        },
      },
    );

    expect(result).toMatchObject([
      { policy: "agent", failed_attempts: 0, delivered: 1, held_at_end: 1 },
      { policy: "deliver_anyway", failed_attempts: 2, delivered: 1, held_at_end: 0 },
      { policy: "hold_all", failed_attempts: 0, delivered: 0, held_at_end: 2 },
    ]);
  },
);
