import Link from "next/link";
import { signalPage } from "../../src/desk/signals";
import compiler from "../../config/compiler.json";
import thresholds from "../../config/thresholds.json";
import type { DeskSnapshot } from "../../src/desk/_fixtures";
import type { DeskQuery } from "../../src/desk/board";
import { opsLink } from "../../src/desk/board";
import {
  clockTime,
  evidenceText,
  fill,
  reasonText,
  type Translate,
} from "../../src/desk/format";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import { LevelChip, Panel } from "./shared";
import { EscalationForm } from "./escalation-form";

export function Signals({
  snapshot,
  t,
  query,
}: {
  snapshot: DeskSnapshot;
  t: Translate;
  query: DeskQuery;
}) {
  const framed = query.embed === "1";
  const { rows, next } = framed
    ? { rows: snapshot.signals, next: undefined }
    : signalPage(snapshot.signals, query.signalsPage);
  return (
    <Panel id="signals" title={t("ops.signals")}>
      {!snapshot.signals.length && <p>{t("state.empty")}</p>}
      <ul className="desk-ruled">
        {rows.map((signal) => (
          <li key={signal.id}>
            <strong>{t(`desk.source.${signal.source}`)}</strong> ·{" "}
            {t("ops.signals.reading_at")}{" "}
            <span className="font-mono">
              {clockTime(signal.reading_at ?? signal.fetched_at)}
            </span>
            {(signal.raw || (signal.source === "met" && signal.district)) && (
              <p>
                {signal.source === "met" && signal.district}
                {signal.source === "met" &&
                  signal.district &&
                  signal.raw &&
                  " · "}
                {signal.raw}
              </p>
            )}
            {signal.stale && <p>{t("ops.signals.stale")}</p>}
            {snapshot.board
              .filter(
                ({ evidence, district, state }) =>
                  evidence?.source === signal.source &&
                  (framed ||
                    (district === signal.district &&
                      state.toLowerCase() === signal.state?.toLowerCase())),
              )
              .map(
                ({ district, level, evidence }) =>
                  evidence && (
                    <p key={district}>
                      {district} · {evidenceText(evidence, level, t)}
                    </p>
                  ),
              )}
          </li>
        ))}
      </ul>
      {next && (
        <Button asChild variant="outline">
          <Link
            href={opsLink(query, { signalsPage: next })}
            prefetch={false}
            scroll={false}
          >
            {t("ops.table.show_more")}
          </Link>
        </Button>
      )}
    </Panel>
  );
}

export function Escalations({
  snapshot,
  t,
  query,
}: {
  snapshot: DeskSnapshot;
  t: Translate;
  query: DeskQuery;
}) {
  return (
    <Panel id="escalations" title={t("ops.queue")}>
      {!snapshot.queue.length && <p>{t("state.empty")}</p>}
      <ul className="desk-ruled">
        {snapshot.queue.map((item) => (
          <li key={item.id}>
            <a
              className="font-mono"
              href={opsLink(query, { order: item.order_id, audit: "1" })}
            >
              {item.order_id}
            </a>{" "}
            · {reasonText(item.reason, t)}
            <EscalationForm id={item.id} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function Bulletin({
  snapshot,
  t,
  sheet = false,
}: {
  snapshot: DeskSnapshot;
  t: Translate;
  sheet?: boolean;
}) {
  const { bulletin, playbooks } = snapshot;
  const min = thresholds.bulletin_min_confidence;
  const records = bulletin && (
    <>
      {bulletin.recorded && <p>{t("ops.bulletin.recorded")}</p>}
      <ul className="desk-ruled">
        {bulletin.records.map((record) => {
          const known = Boolean(record.district);
          const review = record.status === "needs_review" || !known;
          const enabled = playbooks.some(
            (entry) =>
              entry.enabled && entry.id === record.type.replaceAll("_", "-"),
          );
          return (
            <li key={record.id}>
              <strong>
                {record.district ?? t("ops.bulletin.no_district")}
              </strong>{" "}
              <LevelChip level={record.level} t={t} />
              {!sheet && <blockquote>{record.quote}</blockquote>}
              <p>
                {fill(
                  t(
                    review
                      ? "ops.bulletin.confidence_review"
                      : "ops.bulletin.confidence_applied",
                  ),
                  {
                    confidence: record.confidence.toFixed(2),
                    min: min.toFixed(2),
                  },
                )}
              </p>
              {review && known && !sheet && (
                <Button disabled>{t("ops.bulletin.confirm")}</Button>
              )}
              {!enabled && <p>{t("ops.bulletin.no_playbook")}</p>}
              {!enabled && !sheet && (
                <label className="block">
                  {t("ops.bulletin.intent")}
                  <Textarea
                    defaultValue={
                      compiler.policy_intents[
                        record.type as keyof typeof compiler.policy_intents
                      ] ?? ""
                    }
                  />
                  <Button disabled>{t("ops.bulletin.write_playbook")}</Button>
                </label>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
  if (sheet)
    return (
      <section className="floor-sheet bulletin-sheet">
        <div>
          <h2>{t("ops.bulletin.pasted")}</h2>
          <p className="whitespace-pre-line">
            {bulletin?.text.replace(/\n\s*\n/g, "\n") ?? t("ops.bulletin.none")}
          </p>
        </div>
        {records && <div>{records}</div>}
      </section>
    );
  return (
    <Panel id="bulletin" title={t("ops.bulletin")}>
      <label className="block">
        {t("ops.bulletin.input")}
        <Textarea rows={5} />
      </label>
      <Button disabled>{t("ops.bulletin.run")}</Button>
      {records}
    </Panel>
  );
}
