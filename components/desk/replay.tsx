"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { SensitivityResult } from "../../src/replay/sensitivity";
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
  const metric = results.every(
    (row) => row.late_orders === 0 && row.held_at_end !== undefined,
  )
    ? "held_at_end"
    : "late_orders";
  const agent = results.find(({ policy }) => policy === "agent");
  const deliver = results.find(({ policy }) => policy === "deliver_anyway");
  const hold = results.find(({ policy }) => policy === "hold_all");
  return (
    <Panel id="replay" title={t("ops.replay")}>
      {!results.length && <p className="text-ink-3">{t("state.empty")}</p>}
      {results.length > 0 && (
        <div className="replay-layout">
          <ReplayPlot results={results} metric={metric} />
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
                <ReplayComparison agent={agent} hold={hold} metric={metric} />
              )}
              <p>
                {fill(t("ops.replay.no_human_line"), {
                  share: `${(agent.resolved_without_human_share * 100).toFixed(0)}%`,
                  escalations: agent.escalations,
                })}
              </p>
              <ReplaySensitivity />
            </div>
          )}
        </div>
      )}
      {!framed && !!results.length && <ReplayMetrics results={results} />}
    </Panel>
  );
}

function ReplaySensitivity() {
  return usePathname() === "/ops" ? <OpsReplaySensitivity /> : null;
}

function OpsReplaySensitivity() {
  const [results, setResults] = useState<SensitivityResult[]>([]);
  useEffect(() => {
    const request = new AbortController();
    void fetch("/api/replay/sensitivity", { signal: request.signal })
      .then(async (response) => {
        if (response.ok) setResults(await response.json());
      })
      .catch(() => {});
    return () => request.abort();
  }, []);
  return <ReplaySensitivityLine results={results} />;
}

export function ReplaySensitivityLine({
  results,
}: {
  results: SensitivityResult[];
}) {
  const { t } = useLocale();
  const low = results.find(({ factor }) => factor === 0.5);
  const high = results.find(({ factor }) => factor === 1.5);
  if (results.length !== 2 || !low || !high) return null;

  const values = { "{low}": low.avoided, "{high}": high.avoided };
  return (
    <div className="text-[15px] text-ink-3">
      {t("ops.replay.sensitivity")
        .split(/({low}|{high})/)
        .map((part) =>
          part === "{low}" || part === "{high}" ? (
            <span className="font-bold" key={part}>
              {values[part]}
            </span>
          ) : (
            part
          ),
        )}
    </div>
  );
}

type ReplayAxis = "held_at_end" | "late_orders";

function ReplayComparison({
  agent,
  hold,
  metric,
}: {
  agent: ReplaySummary;
  hold: ReplaySummary;
  metric: ReplayAxis;
}) {
  const { t } = useLocale();
  const ours = agent[metric] ?? 0;
  const theirs = hold[metric] ?? 0;
  const held = metric === "held_at_end";
  const [before, after] = fill(
    held ? t("ops.replay.fewer_held") : `{n} ${t("ops.replay.fewer_late")}`,
    { policy: t("ops.replay.policy.hold_all") },
  ).split("{n}");
  return (
    <p>
      {before}
      <strong className={before ? "replay-inline-count" : undefined}>
        {theirs - ours}
      </strong>
      {after}
      <small>
        {fill(t(held ? "ops.replay.held_instead" : "ops.replay.instead"), {
          ours,
          theirs,
        })}
      </small>
    </p>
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

function ReplayPlot({
  results,
  metric,
}: {
  results: ReplaySummary[];
  metric: ReplayAxis;
}) {
  const { t } = useLocale();
  const maximum = (values: number[]) =>
    Math.ceil(Math.max(1, ...values) / 3) * 3;
  const across = maximum(results.map((row) => row[metric] ?? 0));
  const held = metric === "held_at_end";
  const failed = maximum(results.map((row) => row.failed_attempts));
  const fractions = [1 / 3, 2 / 3, 1];
  return (
    <svg
      viewBox="0 0 600 360"
      className="replay-plot"
      role="img"
      aria-label={t("ops.replay")}
    >
      <text x="48" y="19">
        {t("ops.replay.failed_attempts")}
      </text>
      <text x="233" y="350" textAnchor="middle">
        {t(held ? "ops.replay.held" : "ops.replay.late")}
      </text>
      {fractions.map((fraction) => (
        <g key={fraction} className="replay-grid">
          <path
            d={`M 48 ${290 - 220 * fraction} H 418 M ${48 + 370 * fraction} 70 V 290`}
          />
          <text x="29" y={295 - 220 * fraction} textAnchor="end">
            {Math.round(failed * fraction)}
          </text>
          <text x={48 + 370 * fraction} y="325" textAnchor="middle">
            {Math.round(across * fraction)}
          </text>
        </g>
      ))}
      <path className="replay-axes" d="M 48 60 V 290 H 427" />
      <text x="62" y="268">
        {t("ops.replay.better")}
      </text>
      {results.map((row) => (
        <ReplayParcel
          key={row.policy}
          policy={row.policy}
          failed={row.failed_attempts}
          count={row[metric] ?? 0}
          held={held}
          x={48 + (370 * (row[metric] ?? 0)) / across}
          y={290 - (220 * row.failed_attempts) / failed}
        />
      ))}
    </svg>
  );
}

function ReplayParcel({
  policy,
  failed,
  count,
  held,
  x,
  y,
}: {
  policy: ReplaySummary["policy"];
  failed: number;
  count: number;
  held: boolean;
  x: number;
  y: number;
}) {
  const { t } = useLocale();
  return (
    <g
      className={`replay-parcel replay-${policy}`}
      transform={`translate(${x}, ${y})`}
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
        {fill(t(held ? "ops.replay.held_point" : "ops.replay.point"), {
          failed,
          late: count,
          held: count,
        })}
      </text>
    </g>
  );
}
