import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  beatFromQuery,
  fillHeadline,
  focusOf,
  layoutOf,
  loadBeats,
  nextBeat,
  prevBeat,
  railState,
  riderAvailable,
  visibleDevices,
  withEmbed,
} from "../../src/stage/beats";

const wide = {
  id: "signals",
  rail: 1,
  ops: "/ops",
  chat: null,
  rider: null,
  side: null,
  focus: [],
  headline: "headline",
  caption: "caption",
  status: {},
};
const phones = {
  ...wide,
  rail: 4,
  chat: "/chat/example",
  rider: "/rider/District?order=example",
  focus: ["rider"],
  status: { buyer: "buyer", rider: "rider" },
};
const side = { ...wide, side: "/ops?only=compiler" };
const config = {
  autoplay_seconds: 25,
  personas: {
    buyer: { name: "Buyer", place: "District" },
    rider: { name: "Rider", place: "District" },
  },
};

describe("presenter beats", () => {
  it("loads a shorter story and marks the rail by step, including skipped steps", () => {
    const story = loadBeats({
      ...config,
      beats: [1, 2, 2, 4, 5, 6, 6].map((rail, index) => ({
        ...wide,
        rail,
        id: String(index),
      })),
    });
    expect(story.beats).toHaveLength(7);
    expect(railState(story.beats[3], 7)).toEqual([
      "done",
      "done",
      "done",
      "current",
      "todo",
      "todo",
      "todo",
    ]);
  });

  it("refuses to combine a phone with a side column", () => {
    expect(() =>
      loadBeats({ ...config, beats: [{ ...phones, side: side.side }] }),
    ).toThrow(/signals/);
  });

  it("uses one-based bounded navigation", () => {
    expect(
      [undefined, "bogus", "", "2.5", "-4", "99", "3"].map((value) =>
        beatFromQuery(value, 7),
      ),
    ).toEqual([1, 1, 1, 1, 1, 7, 3]);
    expect(nextBeat(1, 7)).toBe(2);
    expect(nextBeat(7, 7)).toBe(7);
    expect(prevBeat(7)).toBe(6);
    expect(prevBeat(1)).toBe(1);
  });

  it("keeps the query and hash when embedding", () => {
    expect(withEmbed("/ops")).toBe("/ops?embed=1");
    expect(withEmbed("/ops?replanned=1#orders")).toBe(
      "/ops?replanned=1&embed=1#orders",
    );
    expect(withEmbed("/ops?embed=0&order=a#note")).toBe(
      "/ops?embed=1&order=a#note",
    );
  });

  it("shows and focuses only the devices present on a beat", () => {
    const [a, b, c, d] = loadBeats({
      ...config,
      beats: [wide, phones, { ...phones, chat: null }, side].map(
        (beat, index) => ({ ...beat, id: String(index) }),
      ),
    }).beats;
    expect(layoutOf(a, true)).toBe("wide");
    expect(layoutOf(b, false)).toBe("phones");
    expect(layoutOf(c, false)).toBe("wide");
    expect(layoutOf(c, true)).toBe("phones");
    expect(layoutOf(d, false)).toBe("side");
    expect(visibleDevices(b, true)).toEqual(["buyer", "rider"]);
    expect(visibleDevices(b, false)).toEqual(["buyer"]);
    expect(visibleDevices(d, true)).toEqual([]);
    expect(focusOf(b, true)).toEqual(["rider"]);
    expect(focusOf(b, false)).toEqual([]);
  });

  it("reads rider availability on each call and requires a boolean true", () => {
    const directory = mkdtempSync(join(tmpdir(), "redah-stage-"));
    const filename = join(directory, "rider.json");
    try {
      expect(riderAvailable(filename)).toBe(false);
      for (const stage_phone of [true, false, "true"]) {
        writeFileSync(filename, JSON.stringify({ stage_phone }));
        expect(riderAvailable(filename)).toBe(stage_phone === true);
      }
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("returns tape parts so report values animate without replacing the words", () => {
    expect(
      fillHeadline("Across {districts}: <b>{orders} parcels</b> at risk", {
        orders: 159,
        districts: 8,
      }),
    ).toEqual([
      { text: "Across " },
      { count: 8 },
      { text: ": " },
      { count: 159, stress: true },
      { text: " parcels", stress: true },
      { text: " at risk" },
    ]);
  });
});
