import type { DisruptionType, RegistryEntry } from "../lib/types";

export function hasEnabledPlaybook(
  playbooks: readonly RegistryEntry[],
  type: DisruptionType,
) {
  return playbooks.some(
    (entry) => entry.enabled && entry.id === type.replaceAll("_", "-"),
  );
}
