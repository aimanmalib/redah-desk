"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LevelChip } from "../../../components/desk/shared";
import { useLocale } from "../../../components/locale-provider";
import clock from "../../../config/clock.json";
import desk from "../../../config/desk.json";
import {
  clockTime,
  deskDate,
  fill,
  type Translate,
} from "../../../src/desk/format";
import type { DataMode } from "../../../src/lib/clock";
import { riderChanges } from "../../../src/rider/changes";
import type { RiderRun } from "../../../src/rider/run";

type Row = RiderRun["rows"][number];

function answerText(reply: Row["reply"], t: Translate) {
  if (!reply) return t("rider.answer.none");
  if (reply.intent === "relocated" && reply.place)
    return fill(t("rider.answer.place"), { place: reply.place });
  return t(`rider.answer.${reply.intent ?? "unclear"}`);
}

function Parcel({ row, changed }: { row: Row; changed: boolean }) {
  const { locale, t } = useLocale();
  const { instruction, evidence, reason } = row;
  const explanation = reason
    ? locale === "ms"
      ? reason.reason_ms
      : reason.reason_en
    : t(row.reasonKey);
  const answer = answerText(row.reply, t);
  const evidenceLabel = evidence
    ? `${t(`rider.evidence.${evidence.source}`)} · ${clockTime(evidence.reading_at)}`
    : null;

  return (
    <li className="rider-parcel" data-open={row.open || undefined}>
      <div className="rider-parcel-heading">
        <span className="rider-id">{row.id}</span>
        {changed && <span className="rider-changed">{t("rider.changed")}</span>}
      </div>
      {(row.open || instruction === "address") && <p>{row.street}</p>}
      <p
        className="rider-plate"
        data-instruction={instruction}
        data-changed={changed || undefined}
      >
        {fill(t(`rider.instruction.${instruction}`), {
          district: row.district,
        })}
      </p>
      <p className="rider-line" title={explanation}>
        {explanation}
      </p>
      {evidenceLabel && <span className="rider-evidence">{evidenceLabel}</span>}
      <p className="rider-line rider-answer" title={answer}>
        {answer}
      </p>
    </li>
  );
}

export function RunView({ run, mode }: { run: RiderRun; mode: DataMode }) {
  const router = useRouter();
  const { locale, t } = useLocale();
  const [seen, setSeen] = useState(() => ({
    rows: run.rows,
    changed: new Set<string>(),
  }));

  if (seen.rows !== run.rows) {
    setSeen({
      rows: run.rows,
      changed: riderChanges(seen.rows, run.rows, seen.changed),
    });
  }

  useEffect(() => {
    const timer = window.setInterval(
      () => router.refresh(),
      desk.refresh_seconds * 1000,
    );
    return () => window.clearInterval(timer);
  }, [router]);

  const dataLabel =
    mode === "live"
      ? t("header.data_live")
      : fill(t("header.mode_short"), {
          date: deskDate(clock.demo_now, locale),
          time: clockTime(clock.demo_now),
        });

  return (
    <main className="rider-shell">
      <div className="rider-heading">
        <h1>{run.district}</h1>
        {run.level && <LevelChip level={run.level} t={t} />}
      </div>
      <p className="rider-mode">{dataLabel}</p>
      <dl className="rider-counts">
        {(["deliver", "hold", "redirect"] as const).map((group) => (
          <div key={group}>
            <dt>{t(`rider.count.${group}`)}</dt>
            <dd>{run.counts[group]}</dd>
          </div>
        ))}
      </dl>
      {run.rows.length ? (
        <ul className="rider-parcels">
          {run.rows.map((row) => (
            <Parcel key={row.id} row={row} changed={seen.changed.has(row.id)} />
          ))}
        </ul>
      ) : (
        <p>{t("rider.empty")}</p>
      )}
    </main>
  );
}
