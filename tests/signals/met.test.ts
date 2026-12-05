import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { deriveMet } from "../../src/signals/derive";
import { parseMet } from "../../src/signals/met";
import { districtsInState } from "../../src/signals/districts";

function records(file: string) {
  return deriveMet(
    parseMet(readFileSync(`data/fixtures/${file}.json`, "utf8")),
    "s",
  );
}

it("matches whole states and bracketed districts and ignores marine warnings", () => {
  const active = records("met-warning").filter((r) => r.status === "active");
  for (const state of [
    "Selangor",
    "W.P. Kuala Lumpur",
    "W.P. Putrajaya",
    "Negeri Sembilan",
    "Melaka",
  ]) {
    for (const district of districtsInState(state))
      expect(active).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ district, level: "watch" }),
        ]),
      );
  }
  expect(active.filter((r) => r.state === "TERENGGANU")).toHaveLength(7);
  expect(active.filter((r) => r.state === "PAHANG")).toHaveLength(6);
  expect(active.filter((r) => r.state === "JOHOR")).toHaveLength(6);
  expect(active.every((r) => !r.evidence?.title?.includes("Rough Seas"))).toBe(
    true,
  );
});

it("reads both numbered sections, merges repeats, and keeps unmatched names as notes", () => {
  const result = records("met-warning-sections").filter(
    (r) => r.evidence?.title === "Thunderstorms Warning",
  );
  for (const district of [
    "Kerian",
    "Larut Matang dan Selama",
    "Manjung",
    "Lipis",
    "Raub",
    ...districtsInState("Penang"),
  ]) {
    expect(result.filter((r) => r.district === district)).toHaveLength(1);
  }
  expect(result.find((r) => r.district === "Kerian")?.starts_at).toBe(
    "2026-11-10T12:00:00.000Z",
  );
  expect(result.find((r) => r.state === "PULAU PINANG")?.starts_at).toBe(
    "2026-11-10T13:00:00.000Z",
  );
  for (const name of [
    "Betong",
    "Julau",
    "Lubok Antu",
    "Song",
    "Kapit",
    "Tatau",
    "Selangau",
    "Marudi",
    "Telang Usan",
  ]) {
    expect(
      result.some(
        (r) =>
          r.district === name ||
          (r.status === "needs_review" && r.review_reason?.includes(name)),
      ),
    ).toBe(true);
  }
});
