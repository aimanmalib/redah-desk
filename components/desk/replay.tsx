import type { ReplaySummary } from "../../src/lib/types";
import { fill, type Translate } from "../../src/desk/format";
import { Panel } from "./shared";

export function Replay({ rows, t }: { rows: ReplaySummary[]; t: Translate }) {
  const agent = rows.find(({ policy }) => policy === "agent");
  const deliver = rows.find(({ policy }) => policy === "deliver_anyway");
  const hold = rows.find(({ policy }) => policy === "hold_all");
  return (
    <Panel id="replay" title={t("ops.replay")}>
      {!rows.length && <p>{t("state.empty")}</p>}
      {rows.length > 0 && (
        <ul className="replay-lanes">
          {rows.map(({ policy, failed_attempts, late_orders }) => (
            <li key={policy}>
              <span className="lane-box" aria-hidden="true" />
              <strong>{t(`ops.replay.policy.${policy}`)}</strong>
              <p>
                {fill(t("ops.replay.point"), {
                  failed: failed_attempts,
                  late: late_orders,
                })}
              </p>
            </li>
          ))}
        </ul>
      )}
      {agent && (
        <div className="replay-proof">
          {deliver && (
            <p>
              <strong>{agent.avoided_vs_deliver_anyway}</strong>{" "}
              {fill(t("ops.replay.avoided_vs"), {
                policy: t("ops.replay.policy.deliver_anyway"),
              })}
            </p>
          )}
          {hold && (
            <p>
              <strong>{hold.late_orders - agent.late_orders}</strong>{" "}
              {fill(t("ops.replay.fewer_late"), {
                policy: t("ops.replay.policy.hold_all"),
              })}
            </p>
          )}
          <p>
            {fill(t("ops.replay.no_human_line"), {
              share: `${(agent.resolved_without_human_share * 100).toFixed(0)}%`,
              escalations: agent.escalations,
            })}
          </p>
        </div>
      )}
    </Panel>
  );
}
