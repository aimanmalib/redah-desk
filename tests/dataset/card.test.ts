import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { renderCard } from "../../src/dataset/card";

test("fills every placeholder in the supplied template and groups thousands", () => {
  const template = readFileSync("data/dataset/card.template.md", "utf8");
  const summary = Object.fromEntries(
    Array.from(template.matchAll(/{{(\w+)}}/g), ([, key]) => [key, 1234]),
  );
  const card = renderCard(template, summary, "https://example.test/repo");
  expect(card).toContain("1,234");
  expect(card).toContain("https://example.test/repo");
  expect(card).not.toMatch(/{{.*?}}/);
});

test("names a missing placeholder", () => {
  expect(() => renderCard("{{absent}}", {}, "")).toThrow("absent");
});
