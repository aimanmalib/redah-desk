import { readdirSync } from "node:fs";
import { expect, test } from "vitest";
import { csv, flood, recordedJkm, withSnapshot, writeJkm } from "./fixtures";

test("finds Alor Gajah's opening and preceding gauge onset from separate timelines", () => {
  withSnapshot(({ reading, run }) => {
    const stamps = readdirSync("data/fixtures/jps")
      .filter((stamp) => /^2026-11-(16|17)T\d{4}$/.test(stamp))
      .sort();
    expect(stamps).toHaveLength(24);
    for (const stamp of stamps) {
      const path = reading(stamp, ["MLK"]);
      const added =
        stamp >= "2026-11-17T1414"
          ? flood("Alor Gajah", "Melaka", stamp.endsWith("1514") ? "42" : "20")
          : "";
      writeJkm(
        path,
        stamp.endsWith("0114")
          ? "<html></html>"
          : recordedJkm(flood("Jasin", "Melaka", "1") + added),
      );
    }
    const result = run("out");
    const [, ...openings] = csv(result("data/episod.csv"));
    expect(openings).toHaveLength(1);
    expect(openings[0].slice(0, 3)).toEqual([
      "Alor Gajah",
      "Melaka",
      "2026-11-17T22:14",
    ]);
    expect(openings[0].slice(5, 9)).toEqual([
      "42",
      expect.any(String),
      "danger",
      "4.0",
    ]);
    const [, ...onsets] = csv(result("data/mula_tolok.csv"));
    expect(onsets.filter((row) => row[0] === "Alor Gajah")).toEqual([
      ["Alor Gajah", "MLK", "2026-11-17T18:14", "warning", "1", "4.0", "0"],
    ]);
    expect(JSON.parse(result("data/ringkasan.json"))).toMatchObject({
      sudah_dibuka: 1,
      bacaan_jkm: 23,
      p_warning: 1,
      m_warning: 42,
    });
  });
}, 30000);
