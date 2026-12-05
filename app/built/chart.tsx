import { layoutRuns } from "../../src/built/layout";
import type { Run } from "../../src/built/runs";

const chartWidth = 1448;
const plotLeft = 78;
const plotWidth = chartWidth - plotLeft - 40;
const axisHeight = 24;
const results = ["passed", "sent_back", "waited"] as const;

function hourLabel(minute: number) {
  return `${String(minute / 60).padStart(2, "0")}:00`;
}

type ChartProps = {
  runs: Run[];
  framed: boolean;
  lead: string;
  keyLabels: Record<Run["result"], string>;
};

function barMarks(
  bars: ReturnType<typeof layoutRuns>["bars"],
  rowHeight: number,
  keyLabels: ChartProps["keyLabels"],
) {
  return bars.map(({ run, x, width, row }, index) => (
    <rect
      key={index}
      x={x + plotLeft + 0.5}
      y={row * rowHeight + 1.5}
      width={width - 1}
      height={rowHeight - 3}
      className={`built-mark built-${run.result}`}
    >
      <title>
        {[run.card, run.started, run.finished, keyLabels[run.result]]
          .filter(Boolean)
          .join(" · ")}
      </title>
    </rect>
  ));
}

function Timeline({ runs, framed, lead, keyLabels }: ChartProps) {
  const laneCount = new Set(runs.map(({ lane }) => lane)).size;
  const { rows, rowHeight, axis, bars } = layoutRuns(
    runs,
    plotWidth,
    framed ? 352 : Math.max(300, laneCount * 13),
  );
  const axisY = rows.length * rowHeight;
  return (
    <svg
      role="img"
      aria-label={lead}
      viewBox={`0 0 ${chartWidth} ${axisY + axisHeight}`}
      className="built-chart"
    >
      <defs>
        <pattern
          id="built-hatch"
          width="4"
          height="4"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <path d="M0 0v4" stroke="currentColor" strokeWidth="1.5" />
        </pattern>
      </defs>
      <path d={`M${plotLeft} ${axisY}h${plotWidth}`} className="built-grid" />
      {axis.ticks.map(({ minute, x }) => (
        <g key={minute} transform={`translate(${x + plotLeft})`}>
          <path d={`M0 0v${axisY + 4}`} className="built-grid" />
          <text y={axisY + 20} textAnchor="middle" className="built-hour">
            {hourLabel(minute)}
          </text>
        </g>
      ))}
      {rows.map(({ lane, card }, row) => (
        <text
          key={lane}
          x="4"
          y={(row + 0.5) * rowHeight}
          dominantBaseline="central"
          className="built-card"
        >
          {card}
        </text>
      ))}
      {barMarks(bars, rowHeight, keyLabels)}
    </svg>
  );
}

export function BuiltChart({ runs, framed, lead, keyLabels }: ChartProps) {
  return (
    <figure className="built-figure">
      <div
        className="built-chart-scroll"
        tabIndex={0}
        role="group"
        aria-label={lead}
      >
        <Timeline
          runs={runs}
          framed={framed}
          lead={lead}
          keyLabels={keyLabels}
        />
      </div>
      <ul className="built-key">
        {results.map((result) => (
          <li key={result}>
            <svg viewBox="0 0 23 11" width="23" height="11" aria-hidden="true">
              <rect
                x="0.5"
                y="0.5"
                width="22"
                height="10"
                className={`built-mark built-${result}`}
              />
            </svg>
            {keyLabels[result]}
          </li>
        ))}
      </ul>
    </figure>
  );
}
