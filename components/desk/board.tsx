import map from "../../data/ref/peta-semenanjung.json";
import stations from "../../data/ref/stesen-jps-datagovmy-2024-02.json";
import { opsLink, type DeskQuery, type District } from "../../src/desk/board";
import {
  clockTime,
  evidenceText,
  fill,
  type Translate,
} from "../../src/desk/format";
import { CountUp } from "../count-up";
import { LevelChip, Panel } from "./shared";

export function DistrictBoard({
  board,
  query,
  t,
  summary,
}: {
  board: District[];
  query: DeskQuery;
  t: Translate;
  summary: string;
}) {
  const districts =
    query.embed === "1" && query.at
      ? board
          .filter(
            ({ level, needs_action }) => level !== "watch" && needs_action > 0,
          )
          .sort((a, b) => b.needs_action - a.needs_action)
      : board;
  const maximum = Math.max(
    1,
    ...districts.map(({ needs_action }) => needs_action),
  );
  return (
    <Panel
      id="districts"
      title={t("ops.board.title")}
      className="district-board"
    >
      <p className="text-sm text-ink-3">{summary}</p>
      {!districts.length && <p>{t("state.empty")}</p>}
      <ul>
        {districts.map((district) => (
          <li key={`${district.state}/${district.district}`}>
            <a
              href={opsLink(
                query,
                {
                  district: district.district,
                  state: undefined,
                  status: undefined,
                  action: undefined,
                },
                "orders",
              )}
            >
              <span>
                {district.district}, {district.state}
              </span>
              <LevelChip level={district.level} t={t} />
              <span
                className="district-bar"
                aria-hidden="true"
                style={
                  {
                    "--district-width": `${(100 * district.needs_action) / maximum}%`,
                  } as React.CSSProperties
                }
              />
              <strong>
                <CountUp value={district.needs_action} />
              </strong>
              {district.evidence && (
                <small className="district-evidence">
                  <span className="font-mono">
                    {clockTime(district.evidence.reading_at)}
                  </span>{" "}
                  {evidenceText(district.evidence, district.level, t)}
                  {district.evidence.source === "jps" && (
                    <span>
                      {" "}
                      ·{" "}
                      {fill(t("ops.board.evidence.jps"), {
                        value: district.evidence.value ?? "",
                        level: t(`level.${district.level}`),
                        threshold: district.evidence.threshold ?? "",
                      })}
                    </span>
                  )}
                  {district.evidence.evacuees != null && (
                    <span>
                      {" "}
                      ·{" "}
                      {fill(t("ops.board.evidence.evacuees"), {
                        count: district.evidence.evacuees,
                      })}
                    </span>
                  )}
                </small>
              )}
            </a>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const centroids = new Map<
  string,
  { lat: number; lon: number; count: number }
>();
for (const { longitude, latitude, district, state } of stations) {
  if (longitude == null || latitude == null || longitude > 105) continue;
  const key = `${state}/${district}`.toLowerCase();
  const current = centroids.get(key) ?? { lat: 0, lon: 0, count: 0 };
  centroids.set(key, {
    lat: current.lat + latitude,
    lon: current.lon + longitude,
    count: current.count + 1,
  });
}

function project(lon: number, lat: number) {
  return [(lon - 99.4) * 54, (6.9 - lat) * 54];
}

const labelX = 320;
const labelSpacing = 17;

function positionedDistricts(board: District[]) {
  return board
    .flatMap((district) => {
      const centre = centroids.get(
        `${district.state}/${district.district}`.toLowerCase(),
      );
      if (!centre) return [];
      const [x, y] = project(
        centre.lon / centre.count,
        centre.lat / centre.count,
      );
      return [{ ...district, x, y }];
    })
    .sort((a, b) => a.y - b.y || a.x - b.x);
}

function DistrictMarker({
  point,
  labelY,
  query,
  t,
}: {
  point: ReturnType<typeof positionedDistricts>[number];
  labelY: number;
  query: DeskQuery;
  t: Translate;
}) {
  const { x, y, district, level, evidence, needs_action } = point;
  return (
    <a
      href={opsLink(
        query,
        {
          district,
          state: undefined,
          action: undefined,
          status: undefined,
        },
        "orders",
      )}
      className={`map-marker level-${level}`}
    >
      <title>{`${district} · ${needs_action} · ${t(`level.${level}`)}`}</title>
      <rect x={x - 4} y={y - 6} width="9" height="9" />
      <text x={labelX} y={labelY}>
        {district} {needs_action}
      </text>
      {evidence?.source === "jkm" && (
        <g>
          <title>
            {fill(t("ops.map.relief"), { count: evidence.centres ?? 0 })}
          </title>
          <rect x={x - 16} y={y - 6} width="9" height="9" />
          <text x={x - 15} y={y + 2} className="map-relief">
            {t("desk.relief_mark")}
          </text>
        </g>
      )}
    </a>
  );
}

function districtLabelRows(board: District[]) {
  const points = positionedDistricts(board);
  const height = Math.max(315, (points.length + 1) * labelSpacing);
  const labels = [];
  let nextRow = labelSpacing;
  for (const [index, point] of points.entries()) {
    const lastRow = height - (points.length - index) * labelSpacing;
    const y = Math.min(lastRow, Math.max(nextRow, point.y + 2));
    labels.push({ point, y, key: `${point.state}/${point.district}` });
    nextRow = y + labelSpacing;
  }
  return { height, labels };
}

export function DistrictMap({
  board,
  t,
  query,
}: {
  board: District[];
  t: Translate;
  query: DeskQuery;
}) {
  const { height, labels } = districtLabelRows(board);
  return (
    <Panel id="district-map" title={t("ops.map")}>
      <svg
        className="district-map"
        viewBox={`0 0 510 ${height}`}
        role="img"
        aria-label={t("ops.map")}
      >
        {map.polygons.map(({ name, ring }) => (
          <polygon
            key={name}
            points={ring
              .map(([lon, lat]) => project(lon, lat).join(","))
              .join(" ")}
          />
        ))}
        {labels.map(({ point, y, key }) => (
          <path
            key={key}
            className="map-leader"
            d={`M ${point.x} ${point.y - 1} L ${labelX - 12} ${y - 4} H ${labelX - 4}`}
          />
        ))}
        {labels.map(({ point, y, key }) => (
          <DistrictMarker
            key={key}
            point={point}
            labelY={y}
            query={query}
            t={t}
          />
        ))}
      </svg>
      <p className="text-sm">
        {t("ops.map.legend_orders")} · {t("ops.map.legend_relief")}
      </p>
    </Panel>
  );
}
