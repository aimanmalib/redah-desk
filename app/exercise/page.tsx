import { connection } from "next/server";
import { Fragment, Suspense } from "react";
import { Tape } from "../../components/floor/tape";
import clock from "../../config/clock.json";
import { clockTime, deskDate, fill } from "../../src/desk/format";
import { deskLocale } from "../../src/desk/request";
import { buildSheet } from "../../src/exercise/sheet";
import { readHours } from "../../src/replay/files";
import { ExerciseStep, ExerciseSummary } from "./details";
import "./exercise.css";

type ExerciseQuery = Promise<{ embed?: string | string[] }>;

async function Exercise({ searchParams }: { searchParams: ExerciseQuery }) {
  await connection();
  const [hours, { locale, t }, query] = await Promise.all([
    readHours(),
    deskLocale(),
    searchParams,
  ]);
  const { steps, summary } = buildSheet(hours);
  const date = deskDate(hours.at(-1)?.at ?? clock.demo_now, locale);
  const headline = fill(t("exercise.title"), { date }).split(/<b>(.*?)<\/b>/);

  return (
    <main className="exercise">
      {query.embed !== "1" && (
        <Tape
          size="desk"
          parts={headline.map((text, index) => ({ text, stress: index === 1 }))}
        />
      )}
      <div className="exercise-sheet">
        {hours.length === 0 ? (
          <p>{t("exercise.none")}</p>
        ) : (
          <>
            <p className="exercise-lead">{t("exercise.lead")}</p>
            {steps.map((step) => (
              <Fragment key={step.at}>
                {step.quiet && (
                  <p className="exercise-quiet">
                    {fill(t("exercise.quiet"), {
                      from: clockTime(step.quiet.from),
                      to: clockTime(step.quiet.to),
                    })}
                  </p>
                )}
                <ExerciseStep step={step} locale={locale} t={t} />
              </Fragment>
            ))}
            <ExerciseSummary summary={summary} t={t} />
          </>
        )}
      </div>
    </main>
  );
}

export default function ExercisePage({
  searchParams,
}: {
  searchParams: ExerciseQuery;
}) {
  return (
    <Suspense>
      <Exercise searchParams={searchParams} />
    </Suspense>
  );
}
