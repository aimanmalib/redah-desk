import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../components/ui/table";
import { reportRows, type EvalReport } from "../../src/evals/report";
import type { Locale } from "../../src/lib/i18n";

export type Translate = (
  key: string,
  values?: Record<string, number | string>,
) => string;
type Row = ReturnType<typeof reportRows>[number];

function Count({ value, tr }: { value: Row["replies"]; tr: Translate }) {
  return (
    <TableCell className="align-top whitespace-normal">
      <span className="font-mono">{tr("of", value)}</span>
      <span className="block font-mono text-xs text-ink-3">
        {tr("time", value)}
      </span>
    </TableCell>
  );
}

function ModelTable({ rows, tr }: { rows: Row[]; tr: Translate }) {
  return (
    <Table className="min-w-2xl">
      <TableHeader>
        <TableRow>
          {["model", "replies", "notices", "warnings", "unanswered"].map(
            (key) => (
              <TableHead
                key={key}
                scope="col"
                className="h-auto max-w-52 py-2 whitespace-normal"
              >
                {tr(`col.${key}`)}
              </TableHead>
            ),
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.model}>
            <TableHead scope="row" className="h-auto p-2 align-top">
              {row.model}
              {row.in_use && (
                <span className="block text-xs text-ink-3">{tr("in_use")}</span>
              )}
            </TableHead>
            <Count value={row.replies} tr={tr} />
            <Count value={row.notices} tr={tr} />
            {row.warnings_run ? (
              <Count value={row.warnings} tr={tr} />
            ) : (
              <TableCell className="align-top">{tr("not_run")}</TableCell>
            )}
            <TableCell className="align-top font-mono">
              {tr("of", { n: row.unanswered, total: row.calls })}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function Diagnostics({ row, tr }: { row: Row; tr: Translate }) {
  if (!row.misses.length) return <p>{tr("no_misses", { model: row.model })}</p>;
  return (
    <section>
      <h2>{tr("misses", { model: row.model })}</h2>
      <Table>
        <TableHeader>
          <TableRow>
            {["case", "expected", "got"].map((key) => (
              <TableHead key={key} scope="col">
                {tr(`miss.${key}`)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {row.misses.map((item, index) => (
            <TableRow key={index} className="font-mono">
              <TableCell className="align-top">{item.case}</TableCell>
              <TableCell className="min-w-48 align-top break-all whitespace-normal">
                {item.expected}
              </TableCell>
              <TableCell className="min-w-48 align-top break-all whitespace-normal">
                {item.got === "no answer" ? tr("no_answer") : item.got}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  );
}

export function Results({
  report,
  current,
  locale,
  tr,
}: {
  report: EvalReport;
  current: Parameters<typeof reportRows>[1];
  locale: Locale;
  tr: Translate;
}) {
  const rows = reportRows(report, current);
  const date =
    report.ran_at &&
    new Intl.DateTimeFormat(locale === "ms" ? "ms-MY" : "en-GB", {
      dateStyle: "long",
      timeStyle: "short",
      timeZone: "Asia/Kuala_Lumpur",
    }).format(new Date(report.ran_at));
  return (
    <>
      {report.fake && <p className="mb-2">{tr("fake")}</p>}
      <ModelTable rows={rows} tr={tr} />
      <div className="my-6 space-y-4">
        {rows.map((row) => (
          <Diagnostics key={row.model} row={row} tr={tr} />
        ))}
      </div>
      <div className="max-w-3xl space-y-2 text-sm text-ink-3">
        <p>{tr("note.sets", { ...report.sets, ...report.warnings })}</p>
        <p>{tr("note.limit")}</p>
        {date && <p>{tr("ran", { date })}</p>}
      </div>
    </>
  );
}
