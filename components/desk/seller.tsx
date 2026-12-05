import type { DeskSnapshot } from "../../src/desk/_fixtures";
import type { DeskOrder } from "../../src/desk/board";
import {
  clockTime,
  deskDate,
  evidenceText,
  fill,
  reasonText,
  type Translate,
} from "../../src/desk/format";
import type { Locale } from "../../src/lib/i18n";
import { Sheet } from "../floor/sheet";
import { Replay } from "./replay";
import { Refresh } from "./runtime";
import { LevelChip } from "./shared";

function SellerRow({
  row,
  locale,
  t,
  followed,
}: {
  row: DeskOrder;
  locale: Locale;
  t: Translate;
  followed: boolean;
}) {
  const question = row.messages.find(
    ({ template_id }) => template_id === "ask_still_here",
  );
  const evidence = row.records[0]?.evidence;
  const reply = row.messages.findLast(({ direction }) => direction === "in");
  return (
    <li data-followed={followed}>
      <p className="font-mono">{row.order.id}</p>
      <div>
        {row.order.address.district}, {row.order.address.state}
        <br />
        <LevelChip level={row.level} t={t} />
      </div>
      <div>
        {evidence && (
          <>
            <strong>{t(`desk.source.${evidence.source}`)}</strong>{" "}
            <time className="font-mono">{clockTime(evidence.reading_at)}</time>
            <br />
            {evidenceText(evidence, row.level, t)}
          </>
        )}
      </div>
      <div>
        <strong>{t(`action.${row.action}`)}</strong>
        <br />
        {t("ops.audit.playbook")} {row.proposal?.playbook_id} v
        {row.proposal?.playbook_version}
        <br />
        {row.guardReason
          ? fill(t("ops.note.log.guard_fail"), {
              reason: reasonText(row.guardReason, t),
            })
          : t("ops.note.log.guard_pass")}
      </div>
      <div>
        {reply ? (
          <>
            <span className="font-mono">{clockTime(reply.at)}</span>{" "}
            {t(`ops.note.channel.${reply.kind}`)}
            <br />“
            {reply.intent
              ? fill(t(`ops.note.reading.${reply.intent}`), {
                  place: reply.place ?? row.order.address.district,
                })
              : reply.text}
            ”
          </>
        ) : question ? (
          <>
            {fill(t("seller.asked"), { time: clockTime(question.at) })}
            <br />
            {t("seller.no_reply")}
          </>
        ) : null}
      </div>
      <div>
        {row.previousPromise !== row.order.promise_date && (
          <del className="block">{deskDate(row.previousPromise, locale)}</del>
        )}
        <strong>{deskDate(row.order.promise_date, locale)}</strong>
      </div>
    </li>
  );
}

function CitedSignals({ rows, t }: { rows: DeskOrder[]; t: Translate }) {
  const citations = new Map<string, React.ReactNode>();
  for (const { records } of rows) {
    for (const {
      evidence,
      level,
      source_refs,
      state,
      district,
      quote,
    } of records) {
      if (!evidence) continue;
      const key = JSON.stringify([
        source_refs.toSorted(),
        evidence.source,
        evidence.reading_at,
        evidence.title,
        evidence.station,
        evidence.source === "jkm" ? [state, district] : null,
      ]);
      if (citations.has(key)) continue;
      citations.set(
        key,
        <li key={key}>
          <strong>{t(`desk.source.${evidence.source}`)}</strong>{" "}
          <span className="font-mono">{clockTime(evidence.reading_at)}</span>
          <br />
          {evidenceText(evidence, level, t)}{" "}
          {quote && <span>· {t("seller.verbatim")}</span>}
        </li>,
      );
    }
  }
  return (
    <>
      <h3>{t("seller.cited")}</h3>
      <ul className="seller-cited">{Array.from(citations.values())}</ul>
    </>
  );
}

function SellerColumns({ t }: { t: Translate }) {
  return (
    <div className="seller-columns" aria-hidden="true">
      {["order", "destination", "signal", "action", "buyer", "promise"].map(
        (column) => (
          <b key={column}>{t(`seller.${column}`)}</b>
        ),
      )}
    </div>
  );
}

export function Seller({
  id,
  snapshot,
  locale,
  t,
  framed,
  followed,
}: {
  id: string;
  snapshot: DeskSnapshot;
  locale: Locale;
  t: Translate;
  framed: boolean;
  followed?: string;
}) {
  const rows = snapshot.orders.filter(
    ({ order, action }) =>
      order.seller_id === id && action !== "deliver_as_normal",
  );
  const preview = framed ? rows.slice(0, 2) : rows;
  const followedRow = framed && rows.find(({ order }) => order.id === followed);
  if (followedRow && !preview.includes(followedRow)) preview[1] = followedRow;
  const remaining = rows.length - preview.length;
  return (
    <main className="desk-shell seller-page" data-framed={framed}>
      <Refresh />
      <Sheet
        title={t("seller.title")}
        stamp={t("ops.stamp.evidence")}
        className={remaining > 0 ? "seller-preview" : undefined}
      >
        <div className="seller-meta">
          <p>
            {fill(t("seller.facts"), {
              orders: rows.length,
              districts: new Set(
                rows.map(({ order }) => order.address.district),
              ).size,
              date: deskDate(snapshot.at, locale),
            })}
          </p>
          <a
            className="desk-button primary"
            href={`/seller/${encodeURIComponent(id)}/pack${framed ? "?embed=1" : ""}`}
          >
            {t("seller.pack")}
          </a>
        </div>
        {!rows.length && <p>{t("state.empty")}</p>}
        {rows.length > 0 && (
          <>
            <SellerColumns t={t} />
            <ul className="seller-orders">
              {preview.map((row) => (
                <SellerRow
                  key={row.order.id}
                  row={row}
                  locale={locale}
                  t={t}
                  followed={row.order.id === followed}
                />
              ))}
            </ul>
            {remaining > 0 && (
              <p>{fill(t("seller.more_orders"), { count: remaining })}</p>
            )}
            <CitedSignals rows={rows} t={t} />
            <p className="seller-audit">{t("seller.from_audit")}</p>
          </>
        )}
      </Sheet>
      <Replay rows={snapshot.replay} framed={framed} />
    </main>
  );
}
