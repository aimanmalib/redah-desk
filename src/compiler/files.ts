import { createHash } from "node:crypto";
import {
  chmodSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import type { RegistryEntry } from "../lib/types";
import { playbookPaths, type CompileInput } from "./input";

const ignored = new Set([
  ".git",
  "node_modules",
  ".data",
  ".next",
  "coverage",
  "next-env.d.ts",
  "tsconfig.tsbuildinfo",
]);

export function snapshot(root: string) {
  const entries = new Map<
    string,
    { hash: string; data: Buffer; mode: number; link: boolean }
  >();
  function walk(relative: string) {
    for (const name of readdirSync(join(root, relative))) {
      if (ignored.has(name)) continue;
      const path = relative ? `${relative}/${name}` : name;
      const full = join(root, path);
      const stat = lstatSync(full);
      if (stat.isDirectory()) {
        walk(path);
      } else if (stat.isFile() || stat.isSymbolicLink()) {
        const link = stat.isSymbolicLink();
        const data = link
          ? Buffer.from(readlinkSync(full))
          : readFileSync(full);
        entries.set(path, {
          hash: createHash("sha256").update(data).digest("hex"),
          data,
          mode: stat.mode & 0o777,
          link,
        });
      }
    }
  }
  walk("");
  return entries;
}

type Snapshot = ReturnType<typeof snapshot>;

export function changes(before: Snapshot, after: Snapshot): string[] {
  return [...new Set([...before.keys(), ...after.keys()])].filter((path) => {
    const old = before.get(path);
    const next = after.get(path);
    return (
      old?.hash !== next?.hash ||
      old?.mode !== next?.mode ||
      old?.link !== next?.link
    );
  });
}

export function restore(root: string, before: Snapshot, after: Snapshot) {
  const changed = changes(before, after);
  for (const path of changed.sort((a, b) => b.length - a.length)) {
    if (after.has(path)) rmSync(join(root, path), { force: true });
  }
  for (const path of changed) {
    const entry = before.get(path);
    if (!entry) continue;
    const full = join(root, path);
    // A file may have been replaced with a directory during the run.
    rmSync(full, { recursive: true, force: true });
    mkdirSync(dirname(full), { recursive: true });
    if (entry.link) symlinkSync(entry.data.toString(), full);
    else {
      writeFileSync(full, entry.data, { mode: entry.mode });
      chmodSync(full, entry.mode);
    }
  }
}

export const registryPath = "config/playbooks.json";

export function registry(root: string): RegistryEntry[] {
  return JSON.parse(readFileSync(join(root, registryPath), "utf8"));
}

export function decisionPath(id: string) {
  return `decisions/${id}.md`;
}

export function register(root: string, id: string, input: CompileInput) {
  const entries = registry(root);
  if (entries.some((entry) => entry.id === id))
    throw new Error(`Playbook already registered: ${id}`);
  entries.push({
    id,
    version: 1,
    enabled: false,
    priority: 0,
    approved_by: null,
    approved_at: null,
  });
  writeFileSync(
    join(root, decisionPath(id)),
    [
      `# ${id}`,
      "",
      "Version 1 was generated from the bulletin below. The registry entry starts disabled pending acceptance and operator approval.",
      "Disable the version in the registry to roll it back.",
      "",
      ...input.bulletin.split(/\r?\n/).map((line) => `> ${line}`),
      "",
    ].join("\n"),
    { flag: "wx" },
  );
  writeFileSync(
    join(root, registryPath),
    JSON.stringify(entries, null, 2) + "\n",
  );
}

export function validateChanges(before: Snapshot, after: Snapshot, id: string) {
  const allowed = playbookPaths(id);
  const files = changes(before, after);
  const extra = files.filter((file) => !allowed.some((path) => path === file));
  if (extra.length)
    throw new Error(`Changes outside the playbook: ${extra.join(", ")}`);
  if (
    allowed.some(
      (file) =>
        !after.has(file) || after.get(file)?.link || !files.includes(file),
    )
  ) {
    throw new Error("The run must write both playbook files as regular files");
  }
  return [...allowed];
}
