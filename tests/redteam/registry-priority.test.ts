import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { loadEnabledPlaybooks } from "../../src/playbooks/registry";

it("refuses two enabled modules with the same type and priority at load time", async () => {
  const root = mkdtempSync(join(tmpdir(), "redah-priority-"));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(root);
  try {
    mkdirSync(join(root, "src", "playbooks"), { recursive: true });
    mkdirSync(join(root, "config"));
    const entries = ["first", "second"].map((id) => {
      writeFileSync(
        join(root, "src", "playbooks", `${id}.ts`),
        `export const meta = ${JSON.stringify({ id, version: 1, disruption_types: ["flood"] })};
         export function propose() { return null; }`,
      );
      return { id, version: 1, enabled: true, priority: 0 };
    });
    writeFileSync(
      join(root, "config", "playbooks.json"),
      JSON.stringify(entries),
    );
    await expect(loadEnabledPlaybooks()).rejects.toThrow(
      /share priority 0 for flood/,
    );
  } finally {
    cwd.mockRestore();
    rmSync(root, { recursive: true, force: true });
  }
});
