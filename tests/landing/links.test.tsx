import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { LandingLinks } from "../../app/(landing)/links";
import { getDictionary } from "../../src/lib/i18n";

it.each([
  [
    "en",
    "How Codex built this today: 24 runs on 18 task cards.",
    "The recorded flood as a tabletop exercise",
    "The official feeds the desk reads",
  ],
  [
    "ms",
    "Cara Codex membina ini hari ini: 24 larian atas 18 kad tugas.",
    "Banjir yang dirakam sebagai latihan meja",
    "Suapan rasmi yang meja baca",
  ],
] as const)(
  "shows the landing links in %s when available",
  async (locale, built, exercise, sources) => {
    const dictionary = getDictionary(locale);
    const t = (key: string) => dictionary[key];
    const directory = await mkdtemp(join(tmpdir(), "redah-landing-links-"));
    const cwd = vi.spyOn(process, "cwd").mockReturnValue(directory);
    const render = async (publicRequest: boolean) =>
      renderToStaticMarkup(await LandingLinks({ t, publicRequest }));
    try {
      const withoutLog = await render(false);
      expect(withoutLog).not.toContain('href="/built"');
      expect(withoutLog).toContain(`href="/exercise">${exercise}</a>`);
      expect(withoutLog).toContain(`href="/sources">${sources}</a>`);
      expect(await render(true)).toBe("");

      await mkdir(join(directory, "data"));
      await writeFile(
        join(directory, "data", "codex-runs.json"),
        JSON.stringify({ runs: [], totals: { runs: 24, cards: 18 } }),
      );

      const local = await render(false);
      expect(local).toContain(`href="/built">${built}</a>`);
      expect(local.indexOf('href="/built"')).toBeLessThan(
        local.indexOf('href="/exercise"'),
      );
      const publicHtml = await render(true);
      expect(publicHtml).toContain(`href="/built">${built}</a>`);
      expect(publicHtml).not.toContain('href="/exercise"');
      expect(publicHtml).not.toContain('href="/sources"');
    } finally {
      cwd.mockRestore();
      await rm(directory, { recursive: true, force: true });
    }
  },
);
