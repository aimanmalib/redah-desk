"use client";

import { useState } from "react";
import { opsLink, type DeskOrder, type DeskQuery } from "../../src/desk/board";
import {
  clockTime,
  deskDate,
  evidenceText,
  fill,
  reasonText,
} from "../../src/desk/format";
import { useLocale } from "../locale-provider";
import { Button } from "../ui/button";
import { Sheet, SheetContent, SheetTitle } from "../ui/sheet";
import { LevelChip, Panel } from "./shared";

const filters = ["state", "district", "action", "status"] as const;

export function Orders({
  rows,
  all,
  query,
  replanned,
  highest,
  watchCount,
}: {
  rows: DeskOrder[];
  all: DeskOrder[];
  query: DeskQuery;
  replanned: number;
  highest: number;
  watchCount: number;
}) {
  const { t } = useLocale();
  const [first] = useState(highest);
  const [page, setPage] = useState(1);
  return (
    <Panel id="orders" title={t("ops.orders")}>
      <p>{fill(t("ops.table.watch_count"), { count: watchCount })}</p>
      <OrderFilters all={all} query={query} />
      {replanned > 0 && (
        <a
          className="desk-button"
          href={opsLink(
            query,
            { replanned: query.replanned ? undefined : "1" },
            "orders",
          )}
        >
          {query.replanned
            ? t("ops.table.show_all")
            : fill(t("ops.table.show_replanned"), { count: replanned })}
        </a>
      )}
      <div className="orders-head" aria-hidden="true">
        {[
          "seller.order",
          "seller.destination",
          "ops.board.title",
          "ops.filter.action",
          "ops.filter.status",
          "ops.audit.evidence",
          "seller.promise",
        ].map((key) => (
          <b key={key}>{t(key)}</b>
        ))}
      </div>
      {rows.length === 0 && <p>{t("state.empty")}</p>}
      <ul className="order-list">
        {rows.slice(0, page * 50).map((row, index) => (
          <OrderRow
            key={row.order.id}
            row={row}
            query={query}
            changed={row.rowid > first && !query.at}
            mobileHidden={index >= page * 20}
          />
        ))}
      </ul>
      {rows.length > page * 20 && (
        <Button
          className={rows.length > page * 50 ? "" : "sm:hidden"}
          variant="outline"
          onClick={() => setPage(page + 1)}
        >
          {t("ops.table.show_more")}
        </Button>
      )}
    </Panel>
  );
}

function OrderFilters({ all, query }: { all: DeskOrder[]; query: DeskQuery }) {
  const { t } = useLocale();
  const options = {
    state: all.map(({ order }) => order.address.state),
    district: all.map(({ order }) => order.address.district),
    action: all.map(({ action }) => action),
    status: all.map(({ order }) => order.status),
  };
  return (
    <form className="order-filters" action="/ops#orders" method="get">
      {Object.entries(query)
        .filter(
          ([key, value]) =>
            value &&
            key !== "watch" &&
            !filters.some((filter) => filter === key),
        )
        .map(([key, value]) => (
          <input type="hidden" name={key} value={value} key={key} />
        ))}
      {filters.map((key) => (
        <label key={key}>
          {t(`ops.filter.${key}`)}
          <select name={key} defaultValue={query[key] ?? ""}>
            <option value="">{t("desk.all")}</option>
            {Array.from(new Set(options[key]))
              .sort()
              .map((value) => (
                <option value={value} key={value}>
                  {key === "action" || key === "status"
                    ? t(`${key}.${value}`)
                    : value}
                </option>
              ))}
          </select>
        </label>
      ))}
      <label className="watch-switch">
        <input
          name="watch"
          type="checkbox"
          role="switch"
          value="1"
          defaultChecked={query.watch === "1"}
        />
        {t("ops.filter.show_watch")}
      </label>
      <Button type="submit">{t("desk.apply")}</Button>
    </form>
  );
}

function OrderRow({
  row,
  changed,
  query,
  mobileHidden,
}: {
  row: DeskOrder;
  changed: boolean;
  query: DeskQuery;
  mobileHidden: boolean;
}) {
  const { locale, t } = useLocale();
  const { order, action, proposal, messages } = row;
  const evidence = row.historicalEvidence ?? row.records[0]?.evidence;
  const reply = messages.findLast(({ direction }) => direction === "in");
  const change = reply?.intent
    ? fill(t("ops.table.change_reply"), {
        intent: t(`intent.${reply.intent}`),
        action: t(`action.${action}`),
      })
    : fill(t("ops.table.change_playbook"), {
        playbook: proposal?.playbook_id ?? "",
        version: proposal?.playbook_version ?? "",
        action: t(`action.${action}`),
      });
  return (
    <li
      className="order-row"
      data-mobile-hidden={mobileHidden}
      data-changed={changed}
    >
      <div>
        <a
          href={opsLink(query, { order: order.id, audit: "1" })}
          className="font-mono font-bold"
        >
          {order.id}
        </a>
        {order.cod && <small className="block">{t("desk.cod")}</small>}
      </div>
      <span>
        {order.address.district}, {order.address.state}
      </span>
      <div>
        <LevelChip level={row.level} t={t} />
      </div>
      <span>{t(`action.${action}`)}</span>
      <span>{t(`status.${order.status}`)}</span>
      <span>{evidence ? evidenceText(evidence, row.level, t) : ""}</span>
      <div>
        {row.previousPromise !== order.promise_date && (
          <del className="block">{deskDate(row.previousPromise, locale)}</del>
        )}
        {deskDate(order.promise_date, locale)}
      </div>
      {changed && (
        <p className="order-changed">
          {fill(t("ops.table.changed"), { change })}
        </p>
      )}
    </li>
  );
}

export function AuditDrawer({ row, close }: { row: DeskOrder; close: string }) {
  const { t } = useLocale();
  const [open, setOpen] = useState(true);
  const reply = row.messages.findLast(({ direction }) => direction === "in");
  const jkm =
    row.jkmEvidence ??
    row.records.find(
      ({ evidence, district }) =>
        evidence?.source === "jkm" &&
        district === (reply?.district ?? row.order.address.district),
    )?.evidence;
  const { proposal } = row;
  return (
    <>
      <div className="audit-preview">
        <h2>
          {t("ops.audit")} · {row.order.id}
        </h2>
        <a href={close} className="desk-button">
          {t("desk.close")}
        </a>
        <p>{t(`action.${row.action}`)}</p>
      </div>
      <Sheet
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) window.location.assign(close);
        }}
      >
        <SheetContent
          className="overflow-y-auto bg-paper p-5"
          showCloseButton={false}
        >
          <SheetTitle>
            {t("ops.audit")} · {row.order.id}
          </SheetTitle>
          <Button asChild variant="outline">
            <a href={close}>{t("desk.close")}</a>
          </Button>
          <p className="font-mono">{clockTime(row.at)}</p>
          {reply?.intent && (
            <p>
              <strong>{t("ops.audit.model")}</strong>{" "}
              {fill(t("ops.audit.model_read"), {
                intent: t(`intent.${reply.intent}`),
                place: reply.place ?? "",
                district: reply.district ?? row.order.address.district,
              })}
            </p>
          )}
          {reply?.intent && jkm && (
            <p>
              {fill(t("ops.audit.jkm_check"), {
                time: clockTime(jkm.reading_at),
                count: jkm.centres ?? 0,
              })}
            </p>
          )}
          <p>
            {t("ops.audit.playbook")}{" "}
            <strong>
              {proposal?.playbook_id ?? ""} v{proposal?.playbook_version ?? ""}
            </strong>
          </p>
          <p>
            {row.guardReason
              ? fill(t("ops.note.log.guard_fail"), {
                  reason: reasonText(row.guardReason, t),
                })
              : t("ops.note.log.guard_pass")}
          </p>
          {row.human && (
            <p>{fill(t("ops.audit.human"), { name: row.human })}</p>
          )}
          <p>{t(`action.${row.action}`)}</p>
        </SheetContent>
      </Sheet>
    </>
  );
}
