import { afterEach, expect, it, vi } from "vitest";
import { POST } from "../../app/api/chat/[orderId]/route";
import { renderMessage, threadFor } from "../../src/chat/thread";
import { decideOrder } from "../../src/engine/loop";
import { setNow } from "../../src/lib/clock";
import { localeCookie } from "../../src/lib/i18n";
import { upsertRecords } from "../../src/signals/store";
import { at, order, record } from "../engine/fixtures";
import { addOrder, jsonRequest, routeDb } from "./fixture";

afterEach(() => {
  setNow(null);
  vi.unstubAllEnvs();
});

it.each(["ms", "en"] as const)(
  "keeps the buyer's %s locale when the desk changes language",
  async (buyer_lang) => {
    setNow(at);
    const fixture = routeDb();
    const { db } = fixture;
    try {
      addOrder(db, { ...order, buyer_lang });
      upsertRecords(db, [{ ...record, level: "warning" }]);
      await decideOrder(db, order.id);
      const deskLocale = buyer_lang === "ms" ? "en" : "ms";
      const path = `/api/chat/${order.id}`;
      const response = await POST(
        jsonRequest(
          path,
          { text: "Saya masih di rumah", locale: deskLocale },
          {
            "Accept-Language": deskLocale,
            Cookie: `${localeCookie}=${deskLocale}`,
          },
        ),
        { params: Promise.resolve({ orderId: order.id }) },
      );
      expect(response.status).toBe(200);
      const [question, reply, confirmation] = threadFor(db, order.id);
      expect(question).toMatchObject({
        locale: buyer_lang,
        template_id: "ask_still_here",
      });
      expect(reply).toMatchObject({ locale: buyer_lang, intent: "still_here" });
      expect(confirmation).toMatchObject({
        locale: buyer_lang,
        template_id: "confirm_deliver",
      });
      expect(renderMessage(confirmation)).not.toBe(
        renderMessage({ ...confirmation, locale: deskLocale }),
      );
    } finally {
      fixture.close();
    }
  },
);
