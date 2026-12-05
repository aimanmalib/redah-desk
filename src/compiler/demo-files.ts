import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { Db } from "../db";
import type { RegistryEntry } from "../lib/types";
import { git } from "./commands";
import { decisionPath, registry, registryPath } from "./files";
import { playbookPaths } from "./input";

export async function resetDemoFiles(db: Db, root = process.cwd()) {
  const baseline = JSON.parse(
    await git(root, "show", `:${registryPath}`),
  ) as RegistryEntry[];
  const shipped = new Set(baseline.map(({ id }) => id));
  const runs = db
    .prepare("SELECT DISTINCT playbook_id FROM compile_runs")
    .pluck()
    .all() as string[];
  const generated = new Set([...runs, ...registry(root).map(({ id }) => id)]);
  const artifacts = [...generated]
    .filter((id) => !shipped.has(id))
    .flatMap((id) => [...playbookPaths(id), decisionPath(id)]);
  const paths = [registryPath, ...artifacts];
  const tracked = (await git(root, "ls-files", "-z", "--", ...paths))
    .split("\0")
    .filter(Boolean);
  if (tracked.length) await git(root, "checkout", "--", ...tracked);
  for (const path of artifacts) {
    if (!tracked.includes(path)) rmSync(join(root, path), { force: true });
  }
  const entries = registry(root);
  if (JSON.stringify(entries) !== JSON.stringify(baseline))
    throw new Error("The playbook registry was not restored");
  const left = artifacts.filter(
    (path) => !tracked.includes(path) && existsSync(join(root, path)),
  );
  if (left.length) throw new Error(`Compiled files remain: ${left.join(", ")}`);
}
