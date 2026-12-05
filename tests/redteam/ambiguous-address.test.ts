import { afterEach, expect, it, vi } from "vitest";
import { handleReply, threadFor } from "../../src/chat/thread";
import { openDb } from "../../src/db";
import { decideOrder } from "../../src/engine/loop";
import { setNow } from "../../src/lib/clock";
import * as model from "../../src/lib/model";
import { orderWithAudit } from "../../src/orders/queries";
import { upsertRecords } from "../../src/signals/store";
import { at, order, record } from "../engine/fixtures";
import { addOrder } from "./fixture";

afterEach(() => {
  setNow(null);
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it.each([
  {
    text: "Send it to 12 Jalan Meru or 7 Jalan Kapar, both in Klang.",
    place: "12 Jalan Meru or 7 Jalan Kapar",
    district: "Klang",
    state: "Selangor",
    multiple_addresses: true,
  },
  {
    text: "I moved to 10 Jalan Ria, Johor Bahru, Johor.",
    place: "10 Jalan Ria",
    district: "Johor Bahru",
    state: "Johor",
    multiple_addresses: false,
  },
  {
    text: "I moved to 9 Jalan Melati in Jeli.",
    place: "9 Jalan Melati",
    district: "Jeli",
    state: null,
    multiple_addresses: false,
  },
])(
  "hands off the location reply with its thread: $text",
  async ({ text, ...location }) => {
    setNow(at);
    vi.stubEnv("REDAH_FAKE_MODEL", "0");
    vi.spyOn(model, "getModel").mockReturnValue({
      async classify(schema) {
        return schema.parse({
          ...location,
          intent: "relocated",
          evacuation_centre: false,
        });
      },
      complete: vi.fn(),
    });
    const db = openDb(":memory:");
    try {
      addOrder(db);
      upsertRecords(db, [{ ...record, level: "warning" }]);
      await decideOrder(db, order.id);
      const id = await handleReply(db, order.id, text);
      const result = orderWithAudit(db, order.id);
      expect(result?.order).toMatchObject({
        status: "escalated",
        address: order.address,
      });
      expect(result?.audit.at(-1)).toMatchObject({
        action_taken: "escalate",
        message_id: id,
      });
      expect(threadFor(db, order.id)).toMatchObject([
        { template_id: "ask_still_here" },
        { id, text, intent: "relocated" },
      ]);
      expect(db.prepare("SELECT resolution FROM escalations").all()).toEqual([
        { resolution: null },
      ]);
    } finally {
      db.close();
    }
  },
);
