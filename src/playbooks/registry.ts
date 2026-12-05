import { readFileSync, renameSync, writeFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import desk from "../../config/desk.json";
import { now } from "../lib/clock";
import type { Playbook, PlaybookMeta, RegistryEntry } from "../lib/types";

export type ListedPlaybook = RegistryEntry & { meta: PlaybookMeta };

function registryPath(): string {
  return join(process.cwd(), "config", "playbooks.json");
}

function readRegistry(): RegistryEntry[] {
  return JSON.parse(readFileSync(registryPath(), "utf8")) as RegistryEntry[];
}

export async function getPlaybook(id: string): Promise<Playbook> {
  if (!/^[a-z][a-z0-9_-]*$/.test(id))
    throw new Error(`Invalid playbook id: ${id}`);
  const path = join(process.cwd(), "src", "playbooks", `${id}.ts`);
  const playbook: Playbook = await import(path);
  if (playbook.meta?.id !== id || typeof playbook.propose !== "function") {
    throw new Error(`Invalid playbook module: ${id}`);
  }
  return playbook;
}

async function withModules(entries: RegistryEntry[]) {
  return Promise.all(
    entries.map(async (entry) => {
      const playbook = await getPlaybook(entry.id);
      if (playbook.meta.version !== entry.version) {
        throw new Error(
          `Version ${entry.version} of ${entry.id} is absent from the checkout`,
        );
      }
      return { entry, playbook };
    }),
  );
}

export function validateRegistry(entries: ListedPlaybook[]): void {
  const seen = new Map<string, string>();
  for (const { enabled, priority, meta } of entries) {
    if (!enabled) continue;
    for (const type of new Set(meta.disruption_types)) {
      const key = JSON.stringify([type, priority]);
      const previous = seen.get(key);
      if (previous)
        throw new Error(
          `Playbooks ${previous} and ${meta.id} share priority ${priority} for ${type}`,
        );
      seen.set(key, meta.id);
    }
  }
}

export async function listPlaybooks(): Promise<ListedPlaybook[]> {
  return (await withModules(readRegistry())).map(({ entry, playbook }) => ({
    ...entry,
    meta: playbook.meta,
  }));
}

export async function loadEnabledPlaybooks(): Promise<Playbook[]> {
  const loaded = await withModules(
    readRegistry().filter(({ enabled }) => enabled),
  );
  validateRegistry(
    loaded.map(({ entry, playbook }) => ({ ...entry, meta: playbook.meta })),
  );
  return loaded
    .sort((a, b) => b.entry.priority - a.entry.priority)
    .map(({ playbook }) => playbook);
}

export async function setEnabled(
  id: string,
  version: number,
  enabled: boolean,
): Promise<void> {
  const snapshot = readFileSync(registryPath(), "utf8");
  const entries = JSON.parse(snapshot) as RegistryEntry[];
  const target = entries.find(
    (entry) => entry.id === id && entry.version === version,
  );
  if (!target) throw new Error(`Playbook ${id} v${version} is not registered`);
  if (target.enabled === enabled) return;
  target.enabled = enabled;
  if (enabled) {
    target.approved_by = desk.operator;
    target.approved_at = now().toISOString();
  }
  const loaded = await withModules(entries.filter((entry) => entry.enabled));
  validateRegistry(
    loaded.map(({ entry, playbook }) => ({ ...entry, meta: playbook.meta })),
  );
  if (readFileSync(registryPath(), "utf8") !== snapshot) {
    throw new Error("The playbook registry changed while validating");
  }
  const temporary = `${registryPath()}.${randomUUID()}.tmp`;
  writeFileSync(temporary, JSON.stringify(entries, null, 2) + "\n", {
    flag: "wx",
  });
  try {
    renameSync(temporary, registryPath());
  } catch (error) {
    unlinkSync(temporary);
    throw error;
  }
}
