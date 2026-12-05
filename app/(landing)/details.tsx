import { Belt } from "../../components/floor/belt";
import { Lanes } from "../../components/floor/lanes";
import { Sheet } from "../../components/floor/sheet";
import { playbookPaths } from "../../src/compiler/input";
import { laneNames, laneStatuses, opsLink } from "../../src/desk/board";
import { floorLanes } from "../../src/desk/floor";
import { fill, type Translate } from "../../src/desk/format";
import type { readDesk } from "../../src/desk/live";

export function LandingFloor({
  snapshot,
  t,
}: {
  snapshot: Awaited<ReturnType<typeof readDesk>>;
  t: Translate;
}) {
  const floor = floorLanes(snapshot.orders, snapshot.sources);
  return (
    <section className="landing-floor">
      <h2>{t("landing.live")}</h2>
      <Belt
        brand={t("app.name")}
        others={floor.others}
        label={t("ops.floor.others")}
        lamps={floor.lamps.map(({ source, lit }) => ({
          source: t(`desk.source.${source}`),
          lit,
        }))}
      />
      <Lanes
        lanes={floor.lanes}
        names={laneNames.map((name) => t(`ops.response.${name}`))}
        links={laneStatuses.map((status) => opsLink({}, { status }, "orders"))}
        highestRevision={snapshot.highest}
        revisions={Object.fromEntries(
          snapshot.orders.map(({ order, rowid }) => [order.id, rowid]),
        )}
        causes={{
          flood: t("type.flood"),
          storm: t("type.storm"),
          road_closure: t("type.road_closure"),
          other: t("type.other"),
          reply: t("ops.lane.cause.reply"),
        }}
      />
    </section>
  );
}

export function How({ t }: { t: Translate }) {
  return (
    <section>
      <h2>{t("landing.how")}</h2>
      <dl className="landing-steps">
        {["signals", "playbook", "guard", "buyer", "audit"].map((step) => (
          <div key={step}>
            <dt>{t(`landing.step.${step}`)}</dt>
            <dd>{t(`landing.step.${step}.text`)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function CompileRoll({
  compile,
  approver,
  t,
}: {
  compile: Awaited<ReturnType<typeof readDesk>>["compile"];
  approver: string | null;
  t: Translate;
}) {
  if (!compile)
    return <p className="landing-empty">{t("landing.compile.none")}</p>;
  const { run, events } = compile;
  const [file] = playbookPaths(run.playbook_id);
  const written = run.files_changed.includes(file);
  const { tests_passed: passed, tests_total: total } = run;
  const tested = run.status === "green" && passed !== null && total !== null;
  const acceptance = events.filter(({ kind }) => kind === "acceptance");
  const teamPassed =
    acceptance.length > 0 &&
    acceptance.every(({ status }) => status === "passed");
  const stamp = approver
    ? t("ops.stamp.approved")
    : tested
      ? fill(t("ops.stamp.tested"), { passed, total })
      : undefined;
  return (
    <Sheet
      title={fill(t("landing.compile.title"), {
        type: t(`type.${run.record_type}`),
      })}
      stamp={stamp}
    >
      <dl className="landing-roll">
        {written && (
          <div>
            <dt>{t("landing.compile.file")}</dt>
            <dd className="font-mono">{file}</dd>
          </div>
        )}
        {tested && (
          <div>
            <dt>{t("landing.compile.tests")}</dt>
            <dd>
              {passed}/{total}
            </dd>
          </div>
        )}
        {teamPassed && (
          <div>
            <dt>{t("landing.compile.team")}</dt>
            <dd>{acceptance.length}</dd>
          </div>
        )}
        {approver && (
          <div>
            <dt>{t("landing.compile.approved")}</dt>
            <dd>{approver}</dd>
          </div>
        )}
      </dl>
    </Sheet>
  );
}
