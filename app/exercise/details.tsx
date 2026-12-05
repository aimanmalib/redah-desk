import {
  clockTime,
  evidenceText,
  fill,
  type Translate,
} from "../../src/desk/format";
import type { buildSheet } from "../../src/exercise/sheet";
import type { Locale } from "../../src/lib/i18n";
import type { DisruptionEvidence, Level } from "../../src/lib/types";

type Sheet = ReturnType<typeof buildSheet>;

function Evidence({
  evidence,
  level,
  locale,
  t,
}: {
  evidence: DisruptionEvidence;
  level: Level;
  locale: Locale;
  t: Translate;
}) {
  const { source } = evidence;
  const formatNumber = new Intl.NumberFormat(
    locale === "ms" ? "ms-MY" : "en-MY",
  );
  let reading;
  let detail;
  if (source === "jps") {
    reading = fill(t("ops.board.evidence.jps"), {
      value: evidence.value?.toFixed(2) ?? "",
      level: t(`level.${level}`).toLowerCase(),
      threshold: evidence.threshold?.toFixed(2) ?? "",
    });
    detail = evidence.station;
  } else if (source === "jkm") {
    reading = fill(t("ops.board.evidence.jkm"), {
      count: formatNumber.format(evidence.centres ?? 0),
    });
    if (evidence.evacuees != null) {
      detail = fill(t("ops.board.evidence.evacuees"), {
        count: formatNumber.format(evidence.evacuees),
      });
    }
  } else {
    reading = evidenceText(
      locale === "ms" ? { ...evidence, title: undefined } : evidence,
      level,
      t,
    );
    detail = evidence.expires_at && clockTime(evidence.expires_at);
  }
  return (
    <span className="exercise-evidence">
      <span className="font-mono">
        {t(`desk.source.${source}`)} {clockTime(evidence.reading_at)}
      </span>
      {" · "}
      {reading}
      {detail && (
        <>
          {" · "}
          {detail}
        </>
      )}
    </span>
  );
}

export function ExerciseStep({
  step,
  locale,
  t,
}: {
  step: Sheet["steps"][number];
  locale: Locale;
  t: Translate;
}) {
  const { at, inject, response, total, delta } = step;
  const totalLine =
    delta === null
      ? fill(t("exercise.total"), { n: total })
      : delta !== 0 &&
        fill(t(delta > 0 ? "exercise.delta_up" : "exercise.delta_down"), {
          n: Math.abs(delta),
        });
  return (
    <section className="exercise-step">
      <h2>
        <time className="font-mono" dateTime={at}>
          {clockTime(at)}
        </time>
      </h2>
      <h3>{t("exercise.inject")}</h3>
      <ul>
        {inject.map(({ district, state, level, evidence, cleared }) => (
          <li key={`${state}/${district}`} className="exercise-inject">
            <strong>{district}</strong>
            <span className="exercise-level">{t(`level.${level}`)}</span>
            {cleared ? (
              <span className="exercise-evidence">{t("exercise.cleared")}</span>
            ) : (
              evidence && (
                <Evidence
                  evidence={evidence}
                  level={level}
                  locale={locale}
                  t={t}
                />
              )
            )}
          </li>
        ))}
      </ul>
      <h3>{t("exercise.response")}</h3>
      <dl className="exercise-response">
        {Object.entries(response).map(([lane, count]) => (
          <div key={lane}>
            <dt>{t(`ops.lane.${lane}`)}</dt>
            <dd className="font-mono">{count}</dd>
          </div>
        ))}
      </dl>
      {totalLine && <p className="exercise-total">{totalLine}</p>}
    </section>
  );
}

export function ExerciseSummary({
  summary,
  t,
}: {
  summary: Sheet["summary"];
  t: Translate;
}) {
  return (
    <>
      <section className="exercise-summary">
        <h2>{t("exercise.after")}</h2>
        <dl>
          <div>
            <dt>{t("exercise.sum.districts")}</dt>
            <dd>{summary.districts}</dd>
          </div>
          <div>
            <dt>{t("exercise.sum.parcels")}</dt>
            <dd>{summary.parcels}</dd>
          </div>
        </dl>
        <p>{fill(t("exercise.by_source"), summary)}</p>
      </section>
      <section className="exercise-discuss">
        <h2>{t("exercise.discuss")}</h2>
        <ul>
          {["q1", "q2", "q3"].map((question) => (
            <li key={question}>{t(`exercise.${question}`)}</li>
          ))}
        </ul>
      </section>
      <p className="exercise-quiet">{t("exercise.sim")}</p>
    </>
  );
}
