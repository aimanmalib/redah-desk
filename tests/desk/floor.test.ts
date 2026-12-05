import { describe, expect, it } from "vitest";
import { laneBoxSize, laneChanges } from "../../src/desk/floor";
import { code128Symbols } from "../../components/floor/barcode";

describe("the sorting floor", () => {
  it("fits the largest box size in every lane", () => {
    const columns = {
      large: [10, 10, 5, 6],
      medium: [14, 14, 7, 8],
      small: [19, 19, 10, 12],
    };
    const rows = { large: 7, medium: 9, small: 14 };
    expect(laneBoxSize([40, 30, 1, 0], columns, rows)).toBe("large");
    expect(laneBoxSize([80, 79, 0, 0], columns, rows)).toBe("medium");
    expect(laneBoxSize([78, 150, 1, 1], columns, rows)).toBe("small");
  });

  it("attributes only arriving parcels to the newest decision", () => {
    const lanes = [
      { ids: ["one"], cause: null },
      { ids: [], cause: null },
    ];
    const next = [
      { ids: [], cause: null },
      { ids: ["one"], cause: "reply" as const },
    ];
    expect(laneChanges(lanes, next)).toEqual([
      { delta: -1, cause: null },
      { delta: 1, cause: "reply" },
    ]);
    expect(laneChanges(lanes, next, true)).toEqual([null, null]);
  });

  it("encodes a parcel id as Code 128 B with a checksum", () => {
    expect(code128Symbols("RDH-30871")).toEqual([
      104, 50, 36, 40, 13, 19, 16, 24, 23, 17, 64, 106,
    ]);
  });
});
