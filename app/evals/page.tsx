import { readFile } from "node:fs/promises";
import { connection } from "next/server";
import { Suspense } from "react";
import { DeskLoading } from "../../components/desk/shared";
import { Tape } from "../../components/floor/tape";
import { deskLocale } from "../../src/desk/request";
import { parseReport } from "../../src/evals/report";
import { Results, type Translate } from "./results";

type Props = {
  searchParams: Promise<{ embed?: string | string[] }>;
};

function fill(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (token, key: string) =>
    String(values[key] ?? token),
  );
}

async function Evals({ searchParams }: Props) {
  await connection();
  const [{ locale, t }, { embed }, data, configured] = await Promise.all([
    deskLocale(),
    searchParams,
    readFile("data/evals.json", "utf8").catch(
      (error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT") return "";
        throw error;
      },
    ),
    readFile("config/models.json", "utf8"),
  ]);
  const current: {
    normalise: string;
    classify: string;
    model_timeout_ms: number;
  } = JSON.parse(configured);
  const report = parseReport(data);
  const tr: Translate = (key, values = {}) => fill(t(`evals.${key}`), values);
  const parts = tr("title")
    .split(/<b>(.*?)<\/b>/g)
    .map((text, index) => ({ text, stress: index % 2 === 1 }));
  const model =
    current.normalise === current.classify
      ? current.normalise
      : `${current.normalise} + ${current.classify}`;

  return (
    <main
      className="desk-shell min-h-dvh bg-paper text-foreground max-sm:[--desk-margin:16px]"
      data-framed={embed === "1" || undefined}
    >
      {embed !== "1" && <Tape parts={parts} size="desk" />}
      <div className="max-w-5xl pb-8">
        <p className="mt-4 mb-6 max-w-3xl text-base">
          {tr("lead", {
            model,
            seconds: (report?.timeout_ms ?? current.model_timeout_ms) / 1000,
          })}
        </p>
        {report ? (
          <Results {...{ report, current, locale, tr }} />
        ) : (
          <p>{tr("none")}</p>
        )}
      </div>
    </main>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<DeskLoading />}>
      <Evals {...props} />
    </Suspense>
  );
}
