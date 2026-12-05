import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { openDb } from "../../src/db";
import { git } from "../../src/compiler/commands";
import { compileInput } from "../../src/compiler/input";
import records from "../../data/fixtures/bulletin-landslide.records.json";

export const input = compileInput.parse({
  bulletin: "Closure notice",
  records,
});

export async function checkout() {
  const root = mkdtempSync(join(tmpdir(), "redah-test-"));
  const db = openDb(":memory:");
  function write(path: string, content: string) {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
  write("config/playbooks.json", "[]\n");
  copyFileSync("config/compiler.json", join(root, "config/compiler.json"));
  write("decisions/T0.md", "# Existing decisions\n");
  write("src/engine/guard.ts", "original\n");
  mkdirSync(join(root, "src/lib"), { recursive: true });
  copyFileSync("src/lib/types.ts", join(root, "src/lib/types.ts"));
  for (const suffix of [".txt", ".records.json"]) {
    const name = "data/fixtures/bulletin-landslide" + suffix;
    mkdirSync(join(root, dirname(name)), { recursive: true });
    copyFileSync(name, join(root, name));
  }
  await git(root, "init", "-b", "test");
  await git(root, "config", "user.email", "t6@example.test");
  await git(root, "config", "user.name", "Compiler test");
  await git(root, "add", ".");
  await git(root, "commit", "-m", "Fixture");
  return {
    root,
    db,
    write,
    cleanup() {
      db.close();
      rmSync(root, { recursive: true, force: true });
    },
  };
}
