import { fill, type Translate } from "../desk/format";
import type { ReplaySummary } from "../lib/types";

export function landingProof(replay: ReplaySummary[], t: Translate) {
  const agent = replay.find(({ policy }) => policy === "agent");
  const baseline = replay.find(({ policy }) => policy === "deliver_anyway");
  return {
    avoided: agent && baseline ? agent.avoided_vs_deliver_anyway : null,
    avoidedLabel: baseline
      ? fill(t("landing.stat.avoided"), { total: baseline.failed_attempts })
      : null,
    resolved: agent
      ? Math.round(agent.resolved_without_human_share * 100)
      : null,
    empty: t("landing.none"),
  };
}
