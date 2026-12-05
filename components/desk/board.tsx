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

export function DistrictMap({
  board,
  t,
  query,
}: {
  board: District[];
  t: Translate;
  query: DeskQuery;
}) {
  return (
    <Panel id="district-map" title={t("ops.map")}>
      <svg
        className="district-map"
        viewBox="0 0 470 315"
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
        {board.map(({ district, state, level, evidence, needs_action }) => {
          const centre = centroids.get(`${state}/${district}`.toLowerCase());
          if (!centre) return null;
          const [x, y] = project(
            centre.lon / centre.count,
            centre.lat / centre.count,
          );
          const relief = evidence?.source === "jkm";
          return (
            <a
              key={`${state}/${district}`}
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
              <title>
                {`${district} · ${needs_action} · ${t(`level.${level}`)}`}
              </title>
              <rect x={x - 4} y={y - 6} width="9" height="9" />
              <text x={x + 9} y={y + 2}>
                {district} {needs_action}
              </text>
              {relief && (
                <g>
                  <title>
                    {fill(t("ops.map.relief"), {
                      count: evidence.centres ?? 0,
                    })}
                  </title>
                  <rect x={x - 16} y={y - 6} width="9" height="9" />
                  <text x={x - 15} y={y + 2} className="map-relief">
                    {t("desk.relief_mark")}
                  </text>
                </g>
              )}
            </a>
          );
        })}
      </svg>
      <p className="text-sm">
        {t("ops.map.legend_orders")} · {t("ops.map.legend_relief")}
      </p>
    </Panel>
  );
}
