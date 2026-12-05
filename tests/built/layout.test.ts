import { describe, expect, it } from "vitest";
import { layoutRuns } from "../../src/built/layout";
import type { Run } from "../../src/built/runs";

const runs: Run[] = [
  {
    lane: "desk",
    card: "T4",
    attempt: 2,
    started: "10:20",
    finished: "11:10",
    result: "passed",
    tokens: 42,
  },
  {
    lane: "engine",
    card: "T3",
    attempt: 1,
    started: "10:30",
    finished: null,
    result: "waited",
    tokens: null,
  },
  {
    lane: "desk",
    card: "T4",
    attempt: 1,
    started: "10:10",
    finished: "10:20",
    result: "sent_back",
    tokens: null,
  },
];

describe("layoutRuns", () => {
  it("orders lanes by their first start and positions attempts on one rounded axis", () => {
    const result = layoutRuns(runs, 180, 30);
    expect(result.rows).toEqual([
      { lane: "desk", card: "T4" },
      { lane: "engine", card: "T3" },
    ]);
    expect(result.rowHeight).toBe(15);
    expect(result.axis).toEqual({
      start: 600,
      end: 690,
      ticks: [
        { minute: 600, x: 0 },
        { minute: 660, x: 120 },
      ],
    });
    expect(result.bars.map(({ x, width, row }) => [x, width, row])).toEqual([
      [40, 100, 0],
      [60, 3, 1],
      [20, 20, 0],
    ]);
  });

  it("fits thirty lanes with a shared row height and keeps a final unfinished bar inside the axis", () => {
    const many = Array.from({ length: 30 }, (_, i) => ({
      ...runs[1],
      lane: String(i),
    }));
    const result = layoutRuns(many, 900, 300);
    expect(result.rows).toHaveLength(30);
    expect(result.rowHeight).toBe(10);
    expect(
      result.bars.every(({ x, width }) => width === 3 && x + width <= 900),
    ).toBe(true);
    expect(layoutRuns(runs, 180, 100).rowHeight).toBe(18);
  });
});
