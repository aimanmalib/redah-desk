"use client";

import type { ReplaySummary } from "../../src/lib/types";
import { fill } from "../../src/desk/format";
import { useLocale } from "../locale-provider";
import { Panel } from "./shared";

export function Replay({
  rows,
  framed,
}: {
  rows: ReplaySummary[];
  framed?: boolean;
}) {
  const { t } = useLocale();
  const results = rows;
  const agent = results.find(({ policy }) => policy === "agent");
  const deliver = results.find(({ policy }) => policy === "deliver_anyway");
  const hold = results.find(({ policy }) => policy === "hold_all");
  return (
    <Panel id="replay" title={t("ops.replay")}>
      {!results.length && <p className="text-ink-3">{t("state.empty")}</p>}
      {results.length > 0 && (
        <div className="replay-layout">
          <ReplayPlot results={results} />
          {agent && (
            <div className="replay-proof">
              {deliver && (
                <p>
                  <strong>{agent.avoided_vs_deliver_anyway}</strong>{" "}
                  {fill(t("ops.replay.avoided_vs"), {
                    policy: t("ops.replay.policy.deliver_anyway"),
                  })}
                  <small>
                    {fill(t("ops.replay.instead"), {
                      ours: agent.failed_attempts,
                      theirs: deliver.failed_attempts,
                    })}
                  </small>
                </p>
              )}
              {hold && (
                <p>
                  <strong>{hold.late_orders - agent.late_orders}</strong>{" "}
                  {fill(t("ops.replay.fewer_late"), {
                    policy: t("ops.replay.policy.hold_all"),
                  })}
                  <small>
                    {fill(t("ops.replay.instead"), {
                      ours: agent.late_orders,
                      theirs: hold.late_orders,
                    })}
                  </small>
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
        </div>
      )}
      {!framed && !!results.length && <ReplayMetrics results={results} />}
    </Panel>
  );
}

const metricKeys = [
  "escalations",
  "messages_sent",
  "replies_handled",
  "avg_days_late",
  "model_calls",
  "cost_per_10k_orders",
  "touched_share",
] as const;

function ReplayMetrics({ results }: { results: ReplaySummary[] }) {
  const { t } = useLocale();
  return (
    <table className="replay-metrics">
      <thead>
        <tr>
          <th scope="col">{t("ops.replay.metric")}</th>
          {results.map(({ policy }) => (
            <th scope="col" key={policy}>
              {t(`ops.replay.policy.${policy}`)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {metricKeys.map((metric) => (
          <tr key={metric}>
            <th scope="row">{t(`ops.replay.metric.${metric}`)}</th>
            {results.map((row) => (
              <td key={row.policy}>{row[metric]}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ReplayPlot({ results }: { results: ReplaySummary[] }) {
  const { t } = useLocale();
  const maximum = (values: number[]) =>
    Math.ceil(Math.max(1, ...values) / 3) * 3;
  const late = maximum(results.map((row) => row.late_orders));
  const failed = maximum(results.map((row) => row.failed_attempts));
  const fractions = [1 / 3, 2 / 3, 1];
  return (
    <svg
      viewBox="0 0 570 348"
      className="replay-plot"
      role="img"
      aria-label={t("ops.replay")}
    >
      <text x="48" y="19">
        {t("ops.replay.failed_attempts")}
      </text>
      <text x="332" y="338">
        {t("ops.replay.late")}
      </text>
      {fractions.map((fraction) => (
        <g key={fraction} className="replay-grid">
          <path
            d={`M 48 ${290 - 220 * fraction} H 418 M ${48 + 370 * fraction} 70 V 290`}
          />
          <text x="40" y={295 - 220 * fraction} textAnchor="end">
            {Math.round(failed * fraction)}
          </text>
          <text x={48 + 370 * fraction} y="309" textAnchor="middle">
            {Math.round(late * fraction)}
          </text>
        </g>
      ))}
      <path className="replay-axes" d="M 48 60 V 290 H 427" />
      <text x="62" y="268">
        {t("ops.replay.better")}
      </text>
      {results.map(({ policy, failed_attempts, late_orders }) => (
        <g
          key={policy}
          className={`replay-parcel replay-${policy}`}
          transform={`translate(${48 + (370 * late_orders) / late}, ${290 - (220 * failed_attempts) / failed})`}
        >
          <rect
            x="-12"
            y="-17"
            width="36"
            height="30"
            className="parcel-cardboard"
          />
          <rect x="-11" y="-5" width="34" height="5" className="parcel-tape" />
          {policy === "agent" && (
            <rect
              x="29"
              y="-18"
              width="62"
              height="22"
              className="parcel-nameplate"
            />
          )}
          <text className="parcel-policy" x="32" y="0">
            {t(`ops.replay.policy.${policy}`)}
          </text>
          <text x="32" y="18">
            {fill(t("ops.replay.point"), {
              failed: failed_attempts,
              late: late_orders,
            })}
          </text>
        </g>
      ))}
    </svg>
  );
}
