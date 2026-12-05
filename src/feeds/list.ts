import type { RegistryEntry } from "../lib/types";

type Status = "reads" | "notice" | "not_yet";
type Group = "weather" | "flood" | "air" | "roads" | "tides" | "relief";

export type Feed = {
  group: Group;
  agency: string;
  name_ms: string;
  name_en: string;
  url: string;
} & (
  { status: "notice"; playbook: string } | { status: Exclude<Status, "notice"> }
);

type FeedRow = Feed & { playbookEnabled: boolean };

export function feedRows(
  feeds: readonly Feed[],
  registry: readonly Pick<RegistryEntry, "id" | "enabled">[],
) {
  const enabled = new Set(
    registry.filter((entry) => entry.enabled).map(({ id }) => id),
  );
  const grouped = new Map<Group, FeedRow[]>();
  const counts: Record<Status, number> = { reads: 0, notice: 0, not_yet: 0 };

  for (const feed of feeds) {
    const rows = grouped.get(feed.group) ?? [];
    const playbookEnabled =
      feed.status === "notice" && enabled.has(feed.playbook);
    rows.push({ ...feed, playbookEnabled });
    grouped.set(feed.group, rows);
    counts[feed.status]++;
  }

  return {
    groups: Array.from(grouped, ([group, rows]) => ({ group, rows })),
    counts,
  };
}
