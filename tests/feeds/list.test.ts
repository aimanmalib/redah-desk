import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { feedRows, type Feed } from "../../src/feeds/list";

const names = {
  agency: "Test",
  name_en: "Feed",
  name_ms: "Suapan",
  url: "https://example.test/",
};
const feeds: Feed[] = [
  { ...names, group: "weather", status: "reads" },
  { ...names, group: "weather", status: "not_yet" },
  { ...names, group: "roads", status: "notice", playbook: "road-closure" },
  { ...names, group: "weather", status: "reads" },
];

describe("official feeds", () => {
  it("groups rows in encounter order and counts each status", () => {
    const { groups, counts } = feedRows(feeds, []);
    expect(
      groups.map(({ group, rows }) => [
        group,
        rows.map(({ status }) => status),
      ]),
    ).toEqual([
      ["weather", ["reads", "not_yet", "reads"]],
      ["roads", ["notice"]],
    ]);
    expect(counts).toEqual({ reads: 2, notice: 1, not_yet: 1 });
  });

  it("uses the enabled flag of any matching registry version", () => {
    const disabled = { id: "road-closure", enabled: false };
    const enabled = { id: "road-closure", enabled: true };
    const other = { id: "flood", enabled: true };
    expect(feedRows(feeds, [other]).groups[1].rows[0].playbookEnabled).toBe(
      false,
    );
    expect(
      feedRows(feeds, [disabled, other]).groups[1].rows[0].playbookEnabled,
    ).toBe(false);
    expect(
      feedRows(feeds, [disabled, enabled]).groups[1].rows[0].playbookEnabled,
    ).toBe(true);
  });

  it("ships eleven feeds in the six NADMA groups", () => {
    const shipped: Feed[] = JSON.parse(
      readFileSync("config/feeds.json", "utf8"),
    );
    expect(shipped).toHaveLength(11);
    const { groups, counts } = feedRows(shipped, []);
    expect(groups.map(({ group }) => group)).toEqual([
      "weather",
      "flood",
      "air",
      "roads",
      "tides",
      "relief",
    ]);
    expect(counts).toEqual({ reads: 4, notice: 1, not_yet: 6 });
  });
});
