import { expect, it } from "vitest";
import { renderTemplate } from "../../src/chat/templates";
import { order } from "../engine/fixtures";

it.each(["ms", "en"] as const)("renders order fields in %s", (buyer_lang) => {
  const text = renderTemplate(
    "ask_still_here",
    { ...order, buyer_lang },
    {
      disruption: "flood",
    },
  );
  expect(text).toContain(order.id);
  expect(text).toContain(order.items_summary);
  expect(text).toContain(buyer_lang === "ms" ? "Adakah" : "Are you");
  expect(text).not.toMatch(/\{\w+\}/);
});
