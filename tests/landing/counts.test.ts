import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { getDictionary } from "../../src/lib/i18n";
import type { ReplaySummary } from "../../src/lib/types";
import config from "../../config/sim.json";
import { readLatest, replayPath, writeJson } from "../../src/replay/files";
import { landingProof } from "../../src/landing/proof";

const agent: ReplaySummary = {
  policy: "agent",
  avoided_vs_deliver_anyway: 41,
  failed_attempts: 17,
  avoided_vs_hold_all: -6,
  resolved_without_human_share: 0.876,
  escalations: 12,
  messages_sent: 100,
  replies_handled: 80,
  late_orders: 64,
  avg_days_late: 2,
  model_calls: 80,
  cost_per_10k_orders: 1,
  touched_share: 0.5,
  coverage: null,
};

describe("landing replay proof", () => {
  it.each(["en", "ms"] as const)(
    "uses the replay files and empty copy in %s",
    async (locale) => {
      const dictionary = getDictionary(locale);
      const t = (key: string) => dictionary[key];
      const directory = await mkdtemp(join(tmpdir(), "redah-landing-"));
      const cwd = vi.spyOn(process, "cwd").mockReturnValue(directory);
      try {
        expect(landingProof(await readLatest(), t)).toEqual({
          avoided: null,
          resolved: null,
          avoidedLabel: null,
          empty: locale === "en" ? "None yet" : "Belum ada",
        });
        await writeJson(replayPath(config.scenario, "agent"), agent);
        await writeJson(replayPath(config.scenario, "deliver_anyway"), {
          ...agent,
          policy: "deliver_anyway",
          failed_attempts: 58,
        });
        expect(landingProof(await readLatest(), t)).toMatchObject({
          avoided: 41,
          resolved: 88,
          avoidedLabel:
            locale === "en"
              ? "of 58 failed delivery attempts avoided"
              : "daripada 58 cubaan hantar gagal dielakkan",
        });
      } finally {
        cwd.mockRestore();
        await rm(directory, { recursive: true, force: true });
      }
    },
  );
});

describe("landing copy", () => {
  it.each([
    [
      "en",
      "Every parcel gets <b>its own decision</b>\nwhile the river rises.",
      [
        "JPS gauges, JKM relief centres and MetMalaysia warnings, read every 15 minutes.",
        "Tested code picks one action from a fixed menu.",
        "Every action is checked before it is applied.",
        "Asked first, in Malay or English, by text or by voice.",
        "Each step keeps its evidence and who decided it.",
      ],
    ],
    [
      "ms",
      "Setiap bungkusan dapat <b>keputusannya sendiri</b>\nketika sungai naik.",
      [
        "Tolok JPS, pusat pemindahan JKM dan amaran MetMalaysia, dibaca setiap 15 minit.",
        "Kod yang diuji memilih satu tindakan daripada menu tetap.",
        "Setiap tindakan disemak sebelum dijalankan.",
        "Ditanya dahulu, dalam bahasa Melayu atau Inggeris, dengan teks atau suara.",
        "Setiap langkah menyimpan buktinya dan siapa yang memutuskannya.",
      ],
    ],
  ] as const)(
    "keeps the specified hero and steps in %s",
    (locale, hero, steps) => {
      const dictionary = getDictionary(locale);
      expect(dictionary["landing.hero"]).toBe(hero);
      expect(
        ["signals", "playbook", "guard", "buyer", "audit"].map(
          (step) => dictionary[`landing.step.${step}.text`],
        ),
      ).toEqual(steps);
    },
  );
});
