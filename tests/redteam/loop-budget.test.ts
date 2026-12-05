import { performance } from "node:perf_hooks";
import { expect, it } from "vitest";
import { openDb } from "../../src/db";
import { runLoop } from "../../src/engine/loop";
import { setNow } from "../../src/lib/clock";
import { upsertRecords } from "../../src/signals/store";
import { at, order, record } from "../engine/fixtures";
import { addOrder } from "./fixture";

it("evaluates a 2,000-order book against 50 active records within two seconds", async () => {
  const db = openDb(":memory:");
  setNow(at);
  try {
    db.transaction(() => {
      for (let index = 0; index < 2_000; index++) {
        const district = `district-${index % 200}`;
        addOrder(db, {
          ...order,
          id: `parcel-${index}`,
          address: { ...order.address, district },
        });
      }
    })();
    upsertRecords(
      db,
      Array.from({ length: 50 }, (_, index) => ({
        ...record,
        id: `record-${index}`,
        district: `district-${index}`,
      })),
    );
    const start = performance.now();
    const result = await runLoop(db);
    const elapsed = performance.now() - start;
    expect(result.replanned).toBe(500);
    expect(result.escalated).toBe(0);
    expect(elapsed).toBeLessThan(2_000);
  } finally {
    setNow(null);
    db.close();
  }
});
