import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parseJkm, deriveJkm } from "../../src/signals/jkm";
import { highestByDistrict } from "../../src/signals/derive";

it("derives the six flood districts and two other disasters with page evidence", () => {
  const page = parseJkm(
    readFileSync("data/fixtures/jkm-pps-2026-11-17.html", "utf8"),
  );
  const records = deriveJkm(page, "s");
  const floods = records.filter((r) => r.type === "flood");
  expect(floods.map((r) => r.district)).toEqual(
    expect.arrayContaining([
      "Larut Matang dan Selama",
      "Manjung",
      "Hilir Perak",
      "Kerian",
      "Kampar",
      "Kuala Selangor",
    ]),
  );
  expect(floods).toHaveLength(6);
  expect(
    records.filter((r) => r.type === "other").map((r) => r.district),
  ).toEqual(expect.arrayContaining(["Gombak", "Miri"]));
  const larut = floods.find((r) => r.district === "Larut Matang dan Selama")!;
  expect(larut).toMatchObject({
    level: "warning",
    expires_at: "2026-11-17T08:10:00.000Z",
    evidence: { centres: 7, evacuees: 785 },
  });
  expect(
    highestByDistrict([larut, { ...larut, level: "danger" }])[0].level,
  ).toBe("danger");
});
