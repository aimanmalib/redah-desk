import { expect, test } from "vitest";
import { getDictionary, t } from "../src/lib/i18n";

test("every Malay screen key has an English translation", () => {
  const ms = getDictionary("ms");
  const en = getDictionary("en");
  expect(Object.keys(ms).length).toBeGreaterThan(0);
  for (const key of Object.keys(ms)) expect(en[key]).toBeTruthy();
  expect(t("header.orders_synthetic", "ms")).toBe("Pesanan sintetik");
});
