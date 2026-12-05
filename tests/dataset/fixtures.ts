import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { load } from "cheerio";

export function recordedJkm(rows: string) {
  const $ = load(readFileSync("data/fixtures/jkm-pps-2026-11-17.html", "utf8"));
  $("#statBuka table tbody").html(rows);
  return $.html();
}

export function flood(district: string, state: string, evacuees: string) {
  return `<tr><td>Banjir</td><td>${state}</td><td>${district}</td><td>1</td><td>1</td><td>${evacuees}</td><td>0</td></tr>`;
}

export function withSnapshot(
  test: (fixture: ReturnType<typeof snapshot>) => void,
) {
  const root = mkdtempSync(join(tmpdir(), "redah-dataset-"));
  try {
    test(snapshot(root));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function snapshot(root: string) {
  const input = join(root, "input");
  return {
    reading(stamp: string, states: string[]) {
      const path = join(input, ...stamp.split("T"));
      mkdirSync(path, { recursive: true });
      for (const state of states) {
        const name = `jps-${state}.html`;
        copyFileSync(join("data/fixtures/jps", stamp, name), join(path, name));
      }
      return path;
    },
    run(name: string, until?: string) {
      const out = join(root, name);
      execFileSync("node", [
        "--import",
        "tsx",
        "scripts/export-dataset.ts",
        "--snapshot",
        input,
        "--out",
        out,
        ...(until ? ["--until", until] : []),
      ]);
      return (file: string) => readFileSync(join(out, file), "utf8");
    },
  };
}

export function writeJkm(path: string, html: string) {
  writeFileSync(join(path, "jkm-pps.html"), html);
}

export function csv(contents: string) {
  return contents
    .trimEnd()
    .split("\r\n")
    .map((line) =>
      Array.from(line.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g), ([, value]) =>
        value.replaceAll('""', '"'),
      ),
    );
}
