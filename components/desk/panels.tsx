import compiler from "../../config/compiler.json";
import thresholds from "../../config/thresholds.json";
import type { DeskSnapshot } from "../../src/desk/_fixtures";
import type { DeskQuery } from "../../src/desk/board";
import { opsLink } from "../../src/desk/board";
import {
  clockTime,
  evidenceText,
  fill,
  type Translate,
} from "../../src/desk/format";
import { Sheet } from "../floor/sheet";
import { Stamp } from "../floor/stamp";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import { LevelChip, Panel } from "./shared";

export function Signals({
  snapshot,
  t,
}: {
  snapshot: DeskSnapshot;
  t: Translate;
}) {
  return (
    <Panel id="signals" title={t("ops.signals")}>
      {!snapshot.signals.length && <p>{t("state.empty")}</p>}
      <ul className="desk-ruled">
        {snapshot.signals.map((signal) => (
          <li key={signal.id}>
            <strong>{t(`desk.source.${signal.source}`)}</strong> ·{" "}
            {t("ops.signals.reading_at")}{" "}
            <span className="font-mono">
              {clockTime(signal.reading_at ?? signal.fetched_at)}
            </span>
            {signal.stale && <p>{t("ops.signals.stale")}</p>}
            {snapshot.board
              .filter(({ evidence }) => evidence?.source === signal.source)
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
            · {t(`intent.${item.reason}`)}
            <details>
              <summary>{t("ops.queue.resolve")}</summary>
              <label className="block">
                {t("ops.queue.note")}
                <Textarea />
              </label>
              <div className="flex flex-wrap gap-2">
                {["note", "refund", "cancel", "compensate"].map(
                  (resolution) => (
                    <Button key={resolution} disabled variant="outline">
                      {t(`ops.queue.${resolution}`)}
                    </Button>
                  ),
                )}
              </div>
            </details>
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
              <blockquote>{record.quote}</blockquote>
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
      <Sheet
        title={t("ops.bulletin.pasted")}
        className="bulletin-sheet"
        stamp={t("ops.stamp.evidence")}
      >
        <p className="font-semibold">
          {bulletin?.text.split("\n")[0] ?? t("ops.bulletin.none")}
        </p>
        {records}
      </Sheet>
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

export function Compiler({
  snapshot,
  t,
}: {
  snapshot: DeskSnapshot;
  t: Translate;
}) {
  const { compile, playbooks } = snapshot;
  const { run, events } = compile ?? {};
  const tested =
    run && run.tests_total !== null && run.tests_total === run.tests_passed;
  const approved = run?.status === "approved";
  const timedOut =
    run && (run.elapsed_ms ?? 0) >= compiler.compile_timeout_s * 1000;
  return (
    <div className="desk-compiler">
      <Panel id="playbooks" title={t("ops.playbooks")}>
        {!playbooks.length && <p>{t("state.empty")}</p>}
        <ul className="desk-ruled">
          {playbooks.map((entry) => (
            <li key={`${entry.id}/${entry.version}`}>
              <b>
                {entry.id} v{entry.version}
              </b>
              <Button disabled variant="outline">
                {t(
                  entry.enabled
                    ? "ops.playbooks.disable"
                    : "ops.playbooks.enable",
                )}
              </Button>
            </li>
          ))}
        </ul>
      </Panel>
      <Sheet title={t("ops.compile.title")} className="compile-roll">
        <ol className="compile-events">
          {events?.length ? (
            events.map((event) => (
              <li key={event.sequence}>
                <span className="font-mono">
                  {(event.elapsed_ms / 1000).toFixed(1)} s
                </span>
                <b>{t(`ops.compile.kind.${event.kind}`)}</b>
                <span>{event.text}</span>
              </li>
            ))
          ) : (
            <li className="compile-empty">{t("ops.compile.empty")}</li>
          )}
        </ol>
        <div className="compile-controls">
          {run && tested && !approved && (
            <Button disabled>{t("ops.playbooks.approve")}</Button>
          )}
          {run && tested && (
            <Button disabled variant="outline">
              {t("ops.compile.view_code")}
            </Button>
          )}
          {run && (run.status === "failed" || timedOut) && (
            <Button variant="outline" disabled={!compiler.rehearsal}>
              {t("ops.compile.use_rehearsal")}
            </Button>
          )}
          {approved && (
            <p>
              {fill(t("ops.compile.replanned"), {
                orders: run.replanned_count,
                dates: run.promise_moved_count,
              })}
            </p>
          )}
          {approved && <Stamp>{t("ops.stamp.approved")}</Stamp>}
          {tested && !approved && (
            <Stamp>
              {fill(t("ops.stamp.tested"), {
                passed: run.tests_passed ?? 0,
                total: run.tests_total ?? 0,
              })}
            </Stamp>
          )}
        </div>
      </Sheet>
    </div>
  );
}
