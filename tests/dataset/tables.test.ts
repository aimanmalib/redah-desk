import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { expect, test } from "vitest";
import { csv, flood, recordedJkm, withSnapshot, writeJkm } from "./fixtures";

test("exports recorded station rows, matched flood counts and intact weather text", () => {
  withSnapshot(({ reading, run }) => {
    const path = reading("2026-11-17T0714", ["KEL", "PRK", "SEL"]);
    const archive = readFileSync("data/fixtures/met-warning.json");
    writeFileSync(join(path, "met-warning.json.gz"), gzipSync(archive));
    const jkm = readFileSync("data/fixtures/jkm-pps-2026-11-17.html", "utf8");
    writeJkm(path, jkm);
    const later = reading("2026-11-17T0744", []);
    writeFileSync(join(later, "met-warning.json"), archive);
    writeFileSync(
      join(later, "jps-KEL.html.gz"),
      gzipSync(readFileSync(join(path, "jps-KEL.html"))),
    );
    const first = run("first", "2026-11-17T15:14");
    const [, ...rows] = csv(first("data/daerah_jam.csv"));
    expect(
      rows
        .filter((row) => row[1] === "KEL")
        .reduce((sum, row) => sum + Number(row[3]), 0),
    ).toBe(35);
    expect(new Set(rows.map((row) => row[0]))).toEqual(
      new Set(["2026-11-17T15:14"]),
    );
    expect(rows.find((row) => row[2] === "Kerian")?.[5]).toBe("danger");
    expect(rows.find((row) => row[2] === "Hulu Selangor")?.slice(3, 6)).toEqual(
      ["8", "7", "normal"],
    );
    const flooded = rows.filter((row) => Number(row[10]) > 0);
    expect(flooded).toHaveLength(6);
    expect(flooded.reduce((sum, row) => sum + Number(row[10]), 0)).toBe(18);
    expect(flooded.reduce((sum, row) => sum + Number(row[11]), 0)).toBe(2245);
    expect(flooded.find((row) => /Larut/i.test(row[2]))?.slice(1, 4)).toEqual([
      "PRK",
      expect.any(String),
      "8",
    ]);
    expect(rows.some((row) => row[2] === "JUMLAH")).toBe(false);
    const [, ...weather] = csv(first("data/amaran_cuaca.csv"));
    expect(weather).toHaveLength(5);
    expect(weather[0][6]).toContain("Kemaman, Dungun, Marang");
    const second = run("second", "2026-11-17T15:14");
    for (const file of [
      "README.md",
      ...[
        "daerah_jam.csv",
        "episod.csv",
        "mula_tolok.csv",
        "amaran_cuaca.csv",
        "ringkasan.json",
      ].map((name) => `data/${name}`),
    ]) {
      expect(second(file)).toBe(first(file));
    }
  });
}, 30000);

test("keeps unmatched JKM districts and counts two folders in the same hour", () => {
  withSnapshot(({ reading, run }) => {
    const path = reading("2026-11-17T0714", ["SEL"]);
    const later = reading("2026-11-17T0744", []);
    writeFileSync(
      join(later, "jps-SEL.html.gz"),
      gzipSync(readFileSync(join(path, "jps-SEL.html"))),
    );
    writeJkm(
      path,
      recordedJkm(
        flood("Shah Alam", "Selangor", "1,200") +
          flood("No gauge district", "Selangor", "10"),
      ),
    );
    const output = run("aliases");
    const [, ...added] = csv(output("data/daerah_jam.csv"));
    expect(JSON.parse(output("data/ringkasan.json"))).toMatchObject({
      bacaan_jps: 2,
      baris_daerah_jam: added.length,
    });
    expect(
      added
        .find((row) => row[0] === "2026-11-17T15:44" && row[2] === "Petaling")
        ?.slice(9),
    ).toEqual(["0", "0", "0"]);
    expect(added.find((row) => row[2] === "Petaling")?.slice(10)).toEqual([
      "1",
      "1200",
    ]);
    expect(
      added.find((row) => row[2] === "No gauge district")?.slice(3, 6),
    ).toEqual(["0", "0", "tiada"]);
  });
}, 30000);
