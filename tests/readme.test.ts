import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const readme = readFileSync("README.md", "utf8");
const screens = "docs/screens";

describe("README shape", () => {
  it("references existing files for relative pictures", () => {
    for (const [, path] of readme.matchAll(
      /!\[[^\]]*\]\(<?([^\s)>]+)>?[^)]*\)/g,
    )) {
      if (!/^(?:[a-z][\w+.-]*:|\/)/i.test(path)) {
        expect(existsSync(path) && statSync(path).isFile(), path).toBe(true);
      }
    }
  });

  it("keeps each screen asset under 500 KB", () => {
    for (const entry of readdirSync(screens, {
      recursive: true,
      withFileTypes: true,
    })) {
      if (entry.isFile()) {
        const path = join(entry.parentPath, entry.name);
        expect(statSync(path).size, path).toBeLessThan(500_000);
      }
    }
  });

  it.each(["Run", "What it does", "Status", "How Codex was used", "Team"])(
    "keeps exactly one %s heading",
    (heading) => {
      expect(readme.match(new RegExp(`^## ${heading}$`, "gm"))).toHaveLength(1);
    },
  );

  it("does not reference working files in shots", () => {
    expect(readme).not.toMatch(/\bshots\//);
  });
});
