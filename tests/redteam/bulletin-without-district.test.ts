import { afterEach, expect, it, vi } from "vitest";
import { POST } from "../../app/api/bulletin/route";
import { runLoop } from "../../src/engine/loop";
import { setNow } from "../../src/lib/clock";
import * as model from "../../src/lib/model";
import { activeRecordsByDistrict } from "../../src/signals/store";
import { at, record } from "../engine/fixtures";
import { addOrder, jsonRequest, routeDb } from "./fixture";

afterEach(() => {
  setNow(null);
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it.each(
  [
    [],
    [
      {
        type: "flood",
        state: "Selangor",
        district: null,
        level: "danger",
        confidence: 0.95,
        expires_at: record.expires_at,
        quote: "Floodwater has blocked the highway.",
      },
    ],
  ].map((records) => ({ records })),
)(
  "persists a review note for a districtless bulletin ($records)",
  async ({ records }) => {
    const fixture = routeDb();
    setNow(at);
    const { db } = fixture;
    const text = "Floodwater has blocked the highway.";
    vi.spyOn(model, "getModel").mockReturnValue({
      async complete(schema) {
        return schema.parse({ records });
      },
      classify: vi.fn(),
    });
    try {
      addOrder(db);
      const response = await POST(jsonRequest("/api/bulletin", { text }));
      expect(response.status).toBe(200);
      expect(
        db.prepare("SELECT status, district FROM disruption_records").all(),
      ).toEqual([{ status: "needs_review", district: null }]);
      expect(activeRecordsByDistrict(db, at).size).toBe(0);
      expect((await runLoop(db)).replanned).toBe(0);
      expect(db.prepare("SELECT raw FROM signals").get()).toEqual({
        raw: text,
      });
    } finally {
      fixture.close();
    }
  },
);
