import { expect, it } from "vitest";
import settings from "../../config/evals.json";
import { noticeCases, replyCases, warningCases } from "../../src/evals/cases";

it("loads the written answers for the shipped fixtures", () => {
  const replies = replyCases();
  expect(replies).toHaveLength(21);
  expect(
    replies.filter(({ expected }) => expected.intent === "relocated"),
  ).toHaveLength(7);
  expect(noticeCases()).toHaveLength(2);
});

it("filters and deduplicates before sorting and sampling warnings", () => {
  const title = settings.warnings.titles[0];
  const csv = [
    "issued,title_en,text_en",
    `2026-11-01T04:00:00,${title},D`,
    `2026-11-01T01:00:00,${title},A`,
    `2026-11-01T03:00:00,${title},C`,
    `2026-11-01T00:00:00,${title},D`,
    `2026-11-01T02:00:00,${title},B`,
    `2026-11-01T00:00:00,${title},Too long`,
    "2026-11-01T00:00:00,Marine,M",
  ].join("\n");
  expect(
    warningCases(csv, { ...settings.warnings, count: 2, max_chars: 1 }),
  ).toEqual([
    {
      id: `2026-11-01T01:00:00 ${title}`,
      text: "A",
      pasted_at: "2026-11-01T01:00:00+08:00",
    },
    {
      id: `2026-11-01T03:00:00 ${title}`,
      text: "C",
      pasted_at: "2026-11-01T03:00:00+08:00",
    },
  ]);
});
