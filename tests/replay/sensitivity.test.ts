import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { jsx } from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { GET } from "../../app/api/replay/sensitivity/route";
import { ReplaySensitivityLine } from "../../components/desk/replay";
import { LocaleProvider } from "../../components/locale-provider";
import config from "../../config/sim.json";
import { getDictionary, type Locale } from "../../src/lib/i18n";
import { replayPath } from "../../src/replay/files";
import {
  scaleFailureRates,
  writeSensitivity,
} from "../../src/replay/sensitivity";
import { first, flood, seedTwo } from "./fixture";

it("scales every attempt probability, caps at one, and preserves other odds", () => {
  for (const factor of [0.5, 1.5]) {
    const { failure_probability, ...other } = scaleFailureRates(config, factor);
    expect(failure_probability).toEqual({
      danger: Math.min(1, config.failure_probability.danger * factor),
      warning: Math.min(1, config.failure_probability.warning * factor),
      normal: Math.min(1, config.failure_probability.normal * factor),
    });
    const { failure_probability: original, ...unchanged } = config;
    expect(other).toEqual(unchanged);
    expect(original.danger).toBeGreaterThan(0);
  }
  expect(
    scaleFailureRates(config, 2 / config.failure_probability.danger)
      .failure_probability.danger,
  ).toBe(1);
});

it("writes deterministic policy differences and serves the configured scenario", async () => {
  const directory = await mkdtemp(join(tmpdir(), "redah-sensitivity-"));
  const cwd = vi.spyOn(process, "cwd");
  try {
    cwd.mockReturnValueOnce(directory);
    expect(await (await GET()).json()).toEqual([]);
    const tiny = { seed: 42, timeline: [{ at: first, records: [flood] }] };
    cwd.mockReturnValueOnce(directory);
    const path = replayPath(config.scenario, "sensitivity");
    await writeSensitivity(path, tiny, seedTwo);
    const original = await readFile(path, "utf8");
    await writeSensitivity(path, tiny, seedTwo);
    expect(await readFile(path, "utf8")).toBe(original);
    cwd.mockReturnValueOnce(directory);
    const rows = await (await GET()).json();
    expect(rows).toEqual(JSON.parse(original));
    expect(rows).toEqual([
      { factor: 0.5, agent_failed: 0, deliver_anyway_failed: 0, avoided: 0 },
      { factor: 1.5, agent_failed: 0, deliver_anyway_failed: 1, avoided: 1 },
    ]);
  } finally {
    cwd.mockRestore();
    await rm(directory, { recursive: true, force: true });
  }
});

const rows = [
  { factor: 1.5, agent_failed: 2, deliver_anyway_failed: 1, avoided: -1 },
  { factor: 0.5, agent_failed: 0, deliver_anyway_failed: 0, avoided: 0 },
];

function render(locale: Locale, results = rows) {
  return renderToStaticMarkup(
    jsx(LocaleProvider, {
      locale,
      dictionary: getDictionary(locale),
      children: jsx(ReplaySensitivityLine, { results }),
    }),
  );
}

it("prints both signed results in each locale and hides missing or different factors", () => {
  const en = render("en");
  expect(en.replace(/<[^>]+>/g, "")).toBe(
    "At half the assumed failure rates: 0 failed attempts avoided. At one and a half times: -1.",
  );
  expect(render("ms").replace(/<[^>]+>/g, "")).toBe(
    "Pada separuh kadar gagal andaian: 0 cubaan gagal dielakkan. Pada satu setengah kali: -1.",
  );
  expect(en).toContain(">0</span>");
  expect(en).toContain(">-1</span>");
  expect(render("en", [])).toBe("");
  expect(render("en", [...rows, { ...rows[0], factor: 2 }])).toBe("");
});
