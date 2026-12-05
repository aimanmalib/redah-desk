import { hasEnabledPlaybook } from "../desk/bulletin-playbooks";
import type { DisruptionType, RegistryEntry } from "../lib/types";
import { registry } from "./files";
import type { journal } from "./store";

const types = {
  flood: true,
  road_closure: true,
  storm: true,
  other: true,
} satisfies Record<DisruptionType, true>;

export function handledKinds(playbooks: readonly RegistryEntry[]) {
  return (Object.keys(types) as DisruptionType[]).filter((type) =>
    hasEnabledPlaybook(playbooks, type),
  ).length;
}

export function learnedCounts(root: string, type: DisruptionType) {
  try {
    const playbooks = registry(root);
    const before = handledKinds(playbooks);
    const after = hasEnabledPlaybook(playbooks, type) ? before : before + 1;
    return { before, after };
  } catch {
    return undefined;
  }
}

export function logLearned(
  log: ReturnType<typeof journal>,
  counts: ReturnType<typeof learnedCounts>,
) {
  try {
    if (counts && counts.before !== counts.after)
      log.add("learned", JSON.stringify(counts));
  } catch {
    // Reporting coverage must not affect approval or replanning.
  }
}
