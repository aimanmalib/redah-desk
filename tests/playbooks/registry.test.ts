import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import {
  getPlaybook,
  listPlaybooks,
  loadEnabledPlaybooks,
  setEnabled,
  validateRegistry,
} from "../../src/playbooks/registry";
import * as flood from "../../src/playbooks/flood";

test("loads shipped modules and their enabled registry metadata", async () => {
  expect((await getPlaybook("flood")).meta).toEqual(flood.meta);
  expect((await loadEnabledPlaybooks()).map(({ meta }) => meta.id)).toEqual(
    expect.arrayContaining(["flood", "storm"]),
  );
  expect(await listPlaybooks()).toContainEqual(
    expect.objectContaining({ id: "flood", enabled: true, meta: flood.meta }),
  );
});

test("requires distinct priorities for enabled playbooks that overlap", () => {
  const entry = {
    id: "flood",
    version: 1,
    enabled: true,
    priority: 0,
    approved_by: null,
    approved_at: null,
    meta: flood.meta,
  };
  const other = { ...entry, id: "other", meta: { ...flood.meta, id: "other" } };
  expect(() => validateRegistry([entry, other])).toThrow(/priority/i);
  expect(() =>
    validateRegistry([entry, { ...other, priority: 1 }]),
  ).not.toThrow();
  expect(() =>
    validateRegistry([entry, { ...other, enabled: false }]),
  ).not.toThrow();
});

test("enables and disables a version while keeping the module available by id", async () => {
  const checkout = process.cwd();
  const temporary = mkdtempSync(join(tmpdir(), "redah-registry-"));
  const cwd = vi.spyOn(process, "cwd").mockReturnValue(temporary);
  try {
    mkdirSync(join(temporary, "config"));
    symlinkSync(join(checkout, "src"), join(temporary, "src"), "junction");
    writeFileSync(
      join(temporary, "config", "playbooks.json"),
      JSON.stringify([
        {
          id: flood.meta.id,
          version: flood.meta.version,
          enabled: false,
          priority: 0,
          approved_by: null,
          approved_at: null,
        },
      ]),
    );
    expect(await loadEnabledPlaybooks()).toEqual([]);
    expect((await getPlaybook(flood.meta.id)).meta).toEqual(flood.meta);
    await setEnabled(flood.meta.id, flood.meta.version, true);
    expect((await loadEnabledPlaybooks()).map(({ meta }) => meta.id)).toEqual([
      flood.meta.id,
    ]);
    expect((await listPlaybooks())[0]).toMatchObject({
      enabled: true,
      approved_by: expect.any(String),
      approved_at: expect.any(String),
    });
    await setEnabled(flood.meta.id, flood.meta.version, false);
    expect(await loadEnabledPlaybooks()).toEqual([]);
  } finally {
    cwd.mockRestore();
    rmSync(temporary, { recursive: true, force: true });
  }
});
