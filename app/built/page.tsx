import { connection } from "next/server";
import { Suspense } from "react";
import { Tape } from "../../components/floor/tape";
import { loadRuns } from "../../src/built/runs";
import { fill } from "../../src/desk/format";
import { deskLocale } from "../../src/desk/request";
import { BuiltChart } from "./chart";
import "./built.css";

type Props = { searchParams: Promise<{ embed?: string | string[] }> };

const totalKeys = ["cards", "runs", "sent_back", "tests", "tokens"] as const;

function BuiltEvidence({
  log,
  framed,
  t,
  formatNumber,
}: {
  log: NonNullable<Awaited<ReturnType<typeof loadRuns>>>;
  framed: boolean;
  t: (key: string) => string;
  formatNumber: (value: number) => string;
}) {
  const compiles = framed
    ? log.compiles
        .toSorted((a, b) => b.started.localeCompare(a.started))
        .slice(0, 2)
    : log.compiles;
  const totals = totalKeys.filter((key) => log.totals[key] !== null);
  return (
    <>
      {totals.length > 0 && (
        <dl className="built-totals">
          {totals.map((key) => (
            <div key={key}>
              <dt>{t(`built.total.${key}`)}</dt>
              <dd>{formatNumber(log.totals[key]!)}</dd>
            </div>
          ))}
        </dl>
      )}
      {compiles.length > 0 && (
        <section className="built-compiles">
          <h2>{t("built.inside")}</h2>
          <ul>
            {compiles.map(({ started, seconds, tests }, index) => (
              <li key={index}>
                {fill(t("built.compile"), {
                  started,
                  seconds: formatNumber(seconds),
                  tests: tests ?? "—",
                })}
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="built-how">{t("built.how")}</p>
    </>
  );
}

async function BuiltContent({ searchParams }: Props) {
  await connection();
  const [{ locale, t }, { embed }, log] = await Promise.all([
    deskLocale(),
    searchParams,
    loadRuns(),
  ]);
  const framed = embed === "1";
  const lead = t("built.lead");
  const parts = t("built.title")
    .split(/<b>(.*?)<\/b>/g)
    .map((text, index) => ({ text, stress: index % 2 === 1 }));
  const formatNumber = new Intl.NumberFormat(
    locale === "ms" ? "ms-MY" : "en-MY",
    {
      maximumFractionDigits: 20,
    },
  ).format;
  return (
    <main className={`built-page${framed ? " built-framed" : ""}`}>
      {!framed && <Tape size="desk" parts={parts} />}
      {log ? (
        <>
          <p className="built-lead">{lead}</p>
          <BuiltChart
            runs={log.runs}
            framed={framed}
            lead={lead}
            keyLabels={{
              passed: t("built.key.passed"),
              sent_back: t("built.key.sent_back"),
              waited: t("built.key.waited"),
            }}
          />
          <BuiltEvidence
            log={log}
            framed={framed}
            t={t}
            formatNumber={formatNumber}
          />
        </>
      ) : (
        <p className="built-lead">{t("built.none")}</p>
      )}
    </main>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense>
      <BuiltContent {...props} />
    </Suspense>
  );
}
