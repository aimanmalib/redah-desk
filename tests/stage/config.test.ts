import { expect, it } from "vitest";
import config from "../../config/stage.json";
import { openDb } from "../../src/db";
import { defaultSeed, seedOrders } from "../../src/orders/seed";
import { loadBeats } from "../../src/stage/beats";

it("agrees with the configured order book for each featured persona and seller", () => {
  const db = openDb(":memory:");
  try {
    const orders = seedOrders(db, defaultSeed);
    const story = loadBeats(config);
    for (const beat of story.beats) {
      if (beat.ops.startsWith("/seller/")) {
        const seller = decodeURIComponent(beat.ops.slice("/seller/".length));
        expect(
          orders.some((order) => order.seller_id === seller),
          `Beat ${beat.id}: seller ${seller} is missing from the order book`,
        ).toBe(true);
      }
      if (!beat.chat) continue;
      const orderId = decodeURIComponent(
        new URL(beat.chat, "http://stage.local").pathname.split("/").at(-1)!,
      );
      const order = orders.find(({ id }) => id === orderId);
      expect(
        order,
        `Beat ${beat.id}: order ${orderId} is missing from the order book`,
      ).toBeDefined();
      if (!order) continue;
      expect(
        beat.chat,
        `Beat ${beat.id}: buyer path for order ${order.id}`,
      ).toMatch(new RegExp(`^/(chat|call)/${encodeURIComponent(order.id)}$`));
      const ops = new URL(beat.ops, "http://stage.local");
      expect(ops.searchParams.get("order"), `Beat ${beat.id}: desk order`).toBe(
        order.id,
      );
      expect(
        beat.rider,
        `Beat ${beat.id}: rider path for ${order.id}`,
      ).toBeTruthy();
      const rider = new URL(beat.rider!, "http://stage.local");
      expect(
        decodeURIComponent(rider.pathname),
        `Beat ${beat.id}: rider district for ${order.id}`,
      ).toBe(`/rider/${order.address.district}`);
      expect(
        rider.searchParams.get("order"),
        `Beat ${beat.id}: rider order`,
      ).toBe(order.id);
      const buyer = beat.personas?.buyer ?? story.personas.buyer;
      expect(buyer.name, `Beat ${beat.id}: buyer name for ${order.id}`).toBe(
        order.buyer_name,
      );
      expect(
        buyer.place,
        `Beat ${beat.id}: buyer district for ${order.id}`,
      ).toBe(order.address.district);
      expect(
        (beat.personas?.rider ?? story.personas.rider).place,
        `Beat ${beat.id}: rider persona district for ${order.id}`,
      ).toBe(order.address.district);
    }
  } finally {
    db.close();
  }
}, 30_000);
