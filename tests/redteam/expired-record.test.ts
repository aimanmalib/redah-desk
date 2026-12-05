import { afterEach, expect, it, vi } from "vitest";
import { POST } from "../../app/api/bulletin/route";
import { latestBulletin } from "../../src/desk/stored";
import { runLoop } from "../../src/engine/loop";
import { setNow } from "../../src/lib/clock";
import * as model from "../../src/lib/model";
import { orderWithAudit } from "../../src/orders/queries";
import { activeRecordsByDistrict } from "../../src/signals/store";
import { at, order, record } from "../engine/fixtures";
import { addOrder, jsonRequest, routeDb } from "./fixture";

afterEach(() => {
  setNow(null);
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it("logs a bulletin record already past expiry without proposing an action", async () => {
  setNow(at);
  const fixture = routeDb();
  const { db } = fixture;
  const text = "Flood warning for Klang ended yesterday.";
  const expires_at = new Date(Date.parse(at) - 86_400_000).toISOString();
  vi.spyOn(model, "getModel").mockReturnValue({
    async complete(schema) {
      return schema.parse({
        records: [
          {
            type: "flood",
            district: record.district,
            state: record.state,
            level: record.level,
            confidence: record.confidence,
            expires_at,
            quote: text,
          },
        ],
      });
    },
    classify: vi.fn(),
  });
  try {
    addOrder(db);
    const response = await POST(jsonRequest("/api/bulletin", { text }));
    expect(response.status).toBe(200);
    expect(latestBulletin(db)).toMatchObject({ text, records: [] });
    expect(activeRecordsByDistrict(db, at).size).toBe(0);
    expect((await runLoop(db)).replanned).toBe(0);
    expect(orderWithAudit(db, order.id)?.audit).toEqual([]);
    expect(
      db
        .prepare("SELECT status, quote, expires_at FROM disruption_records")
        .all(),
    ).toEqual([{ status: "expired", quote: text, expires_at }]);
  } finally {
    fixture.close();
  }
});
