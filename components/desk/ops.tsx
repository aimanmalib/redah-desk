import sources from "../../config/sources.json";
import type { Locale } from "../../src/lib/i18n";
import type { DeskSnapshot } from "../../src/desk/_fixtures";
import {
  boardHeadline,
  deskReport,
  laneNames,
  laneStatuses,
  opsLink,
  type DeskQuery,
} from "../../src/desk/board";
import { floorLanes } from "../../src/desk/floor";
import {
  clockTime,
  deskDate,
  fill,
  reasonText,
  type Translate,
} from "../../src/desk/format";
import { noteData } from "../../src/desk/note";
import { orderPage } from "../../src/desk/table";
import { deskView, followTarget } from "../../src/desk/view";
import { Belt } from "../floor/belt";
import { Lanes } from "../floor/lanes";
import { Note } from "../floor/note";
import { Tape, type TapePart } from "../floor/tape";
import { BulletinForm } from "./bulletin";
import { DistrictBoard, DistrictMap } from "./board";
import { Hours } from "./hours";
import { AuditDrawer, Orders } from "./orders";
import { Bulletin, Escalations, Signals } from "./panels";
import { Compiler } from "./compiler";
import { Replay } from "./replay";
import { DeskFrameReport, Refresh, ScrollToPanel } from "./runtime";

function titleParts(
  headline: ReturnType<typeof boardHeadline>,
  t: Translate,
  locale: Locale,
): TapePart[] {
  const nouns = { districts: headline.districts, orders: headline.orders };
  const label = t(`type.${headline.type}`);
  const template = fill(t(headline.key), {
    type: locale === "ms" ? label.toLowerCase() : label,
  });
  return template
    .split(/(\{districts\}|\{orders\})/)
    .flatMap((part): TapePart[] => {
      if (part !== "{districts}" && part !== "{orders}")
        return part ? [{ text: part }] : [];
      const term = part === "{districts}" ? "districts" : "orders";
      const count = nouns[term];
      const [before, after] = t(
        `count.${term}.${count === 1 ? "one" : "other"}`,
      ).split("{count}");
      return [{ text: before }, { count, stress: true }, { text: after }];
    });
}

function OpsFloor({
  snapshot,
  view,
  query,
  locale,
  t,
}: {
  snapshot: DeskSnapshot;
  view: ReturnType<typeof deskView>;
  query: DeskQuery;
  locale: Locale;
  t: Translate;
}) {
  const framed = query.embed === "1";
  const headline = boardHeadline(view.board, view.orders);
  const target = followTarget(snapshot, query);
  const current =
    !view.viewingHour && target.kind === "order" ? target.row : undefined;
  const note = current && noteData(current, t);
  const floor = floorLanes(view.orders, view.sources);
  const time = clockTime(view.at);
  const date = deskDate(view.at, locale);
  const latest = t("ops.time.latest");
  const chips = snapshot.hours.length
    ? [
        ...snapshot.hours.slice(-5).map((hour) => ({
          href: opsLink(query, { at: clockTime(hour.at) }),
          time: clockTime(hour.at),
          count: hour.totals.needs_action,
          current: hour.at === view.at && view.viewingHour,
        })),
        {
          href: opsLink(query, { at: undefined }),
          time: `${latest} ${clockTime(snapshot.at)}`,
          count: boardHeadline(snapshot.board, snapshot.orders).orders,
          current: !view.viewingHour,
        },
      ]
    : [];
  return (
    <>
      <Hours
        chips={chips}
        title={fill(t("ops.time.title"), { date })}
        play={t("ops.time.play")}
        pause={t("ops.time.pause")}
      />
      <div className="floor-clock">
        {view.viewingHour ? (
          <a href={opsLink(query, { at: undefined })}>
            {fill(t("ops.time.viewing"), { time, date, back: latest })}
          </a>
        ) : (
          <>
            <time>{time}</time> {deskDate(view.at, locale, true)} ·{" "}
            {fill(t("ops.floor.minutes"), {
              count: floor.lamps.length,
              minutes: sources.poll_interval_minutes,
            })}
          </>
        )}
      </div>
      <div id="floor">
        <Belt
          brand={t("app.name")}
          others={floor.others}
          label={t("ops.floor.others")}
          lamps={floor.lamps.map(({ source, lit }) => ({
            source: t(`desk.source.${source}`),
            lit,
          }))}
        />
        <OpsLanes
          floor={floor}
          view={view}
          framed={framed}
          followed={current?.order.id}
          query={query}
          t={t}
        />
      </div>
      <div
        className={`desk-proximity ${view.viewingHour ? "viewing-hour" : ""}`}
      >
        {!view.viewingHour && target.kind === "bulletin" && (
          <Bulletin snapshot={snapshot} t={t} sheet />
        )}
        {note && (
          <Note
            note={note}
            parcelLane={
              framed
                ? floor.lanes.findIndex(({ ids }) => ids.includes(note.id))
                : undefined
            }
            audit={opsLink(query, { order: note.id, audit: "1" })}
            labels={{
              title: t("ops.latest.title"),
              open: t("ops.latest.open"),
              log: t("ops.note.log"),
              order: t("ops.note.order"),
              district: t("ops.note.district"),
              deliver: t("ops.note.deliver"),
            }}
          />
        )}
        <DistrictBoard
          board={view.board}
          t={t}
          query={query}
          summary={fill(t("ops.board.summary"), { date, view: latest, time })}
        />
      </div>
      {framed && <DeskFrameReport report={deskReport(headline, view.at)} />}
    </>
  );
}

function OpsLanes({
  floor,
  view,
  framed,
  followed,
  query,
  t,
}: {
  floor: ReturnType<typeof floorLanes>;
  view: ReturnType<typeof deskView>;
  framed: boolean;
  followed?: string;
  query: DeskQuery;
  t: Translate;
}) {
  const byId = new Map(view.orders.map((row) => [row.order.id, row]));
  const lines = floor.lanes.map(({ ids }, index) =>
    (index === 3
      ? ids.slice(-2)
      : ids.includes(followed ?? "")
        ? [followed!]
        : []
    ).map((id) => {
      const row = byId.get(id)!;
      const reason = view.queue.find(({ order_id }) => order_id === id)?.reason;
      const text = reason
        ? fill(t("ops.lane.line.escalated"), {
            district: row.order.address.district,
            reason: reasonText(reason, t),
          })
        : t(`action.${row.action}`);
      return { id, href: opsLink(query, { order: id }), text };
    }),
  );
  return (
    <Lanes
      lanes={floor.lanes}
      highestRevision={view.highest}
      revisions={Object.fromEntries(
        floor.lanes.flatMap(({ ids }) =>
          ids.map((id) => [id, byId.get(id)!.rowid]),
        ),
      )}
      framed={framed}
      viewingHour={view.viewingHour}
      followed={followed}
      lines={lines}
      names={laneNames.map((name) =>
        t(`ops.${framed ? "lane" : "response"}.${name}`),
      )}
      links={laneStatuses.map((status) =>
        opsLink(
          query,
          { status, district: undefined, state: undefined, action: undefined },
          "orders",
        ),
      )}
      decide={{
        href: opsLink(query, {}, "escalations"),
        text: t("ops.lane.decide"),
      }}
      causes={{
        reply: t("ops.lane.cause.reply"),
        flood: t("type.flood"),
        storm: t("type.storm"),
        road_closure: t("type.road_closure"),
        other: t("type.other"),
      }}
    />
  );
}

export function Ops({
  snapshot,
  query,
  locale,
  t,
}: {
  snapshot: DeskSnapshot;
  query: DeskQuery;
  locale: Locale;
  t: Translate;
}) {
  const framed = query.embed === "1";
  if (query.only === "compiler")
    return <OpsCompiler snapshot={snapshot} query={query} />;
  const tableFilters = { ...query, ordersPage: undefined };
  const view = deskView(snapshot, query.at);
  const headline = boardHeadline(view.board, view.orders);
  const audit =
    !view.viewingHour && query.audit === "1"
      ? snapshot.orders.find(({ order }) => order.id === query.order)
      : undefined;
  const approval = snapshot.approval?.orderIds ?? [];
  return (
    <main
      className="desk-shell"
      data-framed={framed}
      data-viewing-hour={view.viewingHour}
      data-panel={query.panel}
    >
      <Refresh />
      <ScrollToPanel
        id={
          query.panel === "replay" || query.panel === "bulletin"
            ? query.panel
            : undefined
        }
      />
      {!framed && (
        <>
          <Tape size="desk" parts={titleParts(headline, t, locale)} />
          <p className="desk-lead">{t("ops.lead")}</p>
        </>
      )}
      <OpsFloor
        snapshot={snapshot}
        view={view}
        query={query}
        locale={locale}
        t={t}
      />
      <div className="desk-pair after-floor">
        <div>
          <DistrictMap board={view.board} query={query} t={t} />
          <Escalations snapshot={snapshot} query={query} t={t} />
        </div>
        <Signals snapshot={view} t={t} query={query} />
      </div>
      <div className="desk-pair compiler-pair">
        <BulletinForm
          query={query}
          playbooks={snapshot.playbooks}
          initial={snapshot.bulletin}
        />
        <Compiler
          key={JSON.stringify(snapshot.compile?.run ?? query.run)}
          playbooks={snapshot.playbooks}
          initial={snapshot.compile}
          query={query}
        />
      </div>
      <Replay rows={snapshot.replay} framed={framed} />
      <Orders
        key={JSON.stringify(tableFilters)}
        page={orderPage(view.orders, query, approval)}
        query={query}
        replanned={approval.length}
        watchCount={
          view.orders.filter(
            ({ level, action }) =>
              level === "watch" && action === "deliver_as_normal",
          ).length
        }
        highest={
          snapshot.highest ??
          Math.max(0, ...snapshot.orders.map(({ rowid }) => rowid))
        }
      />
      {audit && (
        <AuditDrawer row={audit} close={opsLink(query, { audit: undefined })} />
      )}
    </main>
  );
}

export function OpsCompiler({
  snapshot,
  query,
}: {
  snapshot: Pick<DeskSnapshot, "playbooks" | "compile">;
  query: DeskQuery;
}) {
  return (
    <main
      className="desk-shell compiler-only"
      data-framed={query.embed === "1"}
    >
      <Refresh />
      <Compiler
        key={JSON.stringify(snapshot.compile?.run ?? query.run)}
        playbooks={snapshot.playbooks}
        initial={snapshot.compile}
        query={query}
      />
    </main>
  );
}
