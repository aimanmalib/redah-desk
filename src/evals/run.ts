import { classifyReply } from "../chat/classifier";
import { now } from "../lib/clock";
import type { Model } from "../lib/model";
import type { ClassifiedReply, DisruptionRecord } from "../lib/types";
import { stateName } from "../signals/districts";
import { normaliseBulletin, type Bulletin } from "../signals/normaliser";
import type {
  NoticeFields,
  noticeCases,
  replyCases,
  warningCases,
} from "./cases";

type Cases = {
  replies: ReturnType<typeof replyCases>;
  notices: ReturnType<typeof noticeCases>;
  warnings: ReturnType<typeof warningCases>;
};

type Settings = {
  concurrency: number;
  reply_destination: Parameters<typeof classifyReply>[1];
  warnings: { dataset: string };
};

type Timed<T> = { answer: T | null; ms: number };
type Miss = {
  set: "replies" | "notices";
  case: string;
  expected: string;
  got: string;
};

async function timed<T>(call: () => Promise<T | null>): Promise<Timed<T>> {
  const start = performance.now();
  try {
    return { answer: await call(), ms: performance.now() - start };
  } catch {
    return { answer: null, ms: performance.now() - start };
  }
}

async function withConcurrency(tasks: (() => Promise<void>)[], limit: number) {
  let index = 0;
  await Promise.all(
    Array.from(
      { length: Math.min(tasks.length, Math.max(1, limit)) },
      async () => {
        while (index < tasks.length) await tasks[index++]();
      },
    ),
  );
}

function summary(results: Timed<unknown>[]) {
  const times = results
    .filter(({ answer }) => answer !== null)
    .map(({ ms }) => ms)
    .sort((a, b) => a - b);
  return {
    cases: results.length,
    answered: times.length,
    median_ms: Math.round(times[Math.floor(times.length / 2)] ?? 0),
    slowest_ms: Math.round(times.at(-1) ?? 0),
  };
}

function miss(
  set: Miss["set"],
  name: string,
  expected: unknown,
  got: unknown,
): Miss {
  return {
    set,
    case: name,
    expected: JSON.stringify(expected),
    got: got === null ? "no answer" : JSON.stringify(got),
  };
}

function replyFields(reply: ClassifiedReply, relocated: boolean) {
  const { intent, evacuation_centre, district } = reply;
  return relocated ? { intent, evacuation_centre, district } : { intent };
}

function scoreReplies(
  cases: Cases["replies"],
  results: Timed<ClassifiedReply>[],
  misses: Miss[],
) {
  const counts = { intent: 0, relocated: 0, relief_centre: 0, district: 0 };
  cases.forEach(({ name, expected }, index) => {
    const { answer } = results[index];
    const relocated = expected.intent === "relocated";
    const intentRight = answer?.intent === expected.intent;
    const reliefRight =
      answer?.intent === "relocated" &&
      answer.evacuation_centre === expected.evacuation_centre;
    const districtRight =
      answer?.intent === "relocated" && answer.district === expected.district;
    counts.intent += Number(intentRight);
    counts.relocated += Number(relocated);
    counts.relief_centre += Number(relocated && reliefRight);
    counts.district += Number(relocated && districtRight);
    if (!intentRight || (relocated && (!reliefRight || !districtRight))) {
      misses.push(
        miss(
          "replies",
          name,
          replyFields(expected, relocated),
          answer && replyFields(answer, relocated),
        ),
      );
    }
  });
  return { ...summary(results), ...counts };
}

async function readBulletin(bulletin: Bulletin, model: Model) {
  const { records } = await normaliseBulletin(bulletin, model);
  return records.length === 1 &&
    records[0].review_reason === "needs review: model unavailable"
    ? null
    : records;
}

function noticeSet(records: NoticeFields[]) {
  const keys = records.map(({ type, state, district }) =>
    JSON.stringify({ type, state, district }),
  );
  return [...new Set(keys)].sort().map((key): NoticeFields => JSON.parse(key));
}

function scoreNotices(
  cases: Cases["notices"],
  results: Timed<DisruptionRecord[]>[],
  misses: Miss[],
) {
  let exact = 0;
  cases.forEach(({ name, expected }, index) => {
    const wanted = noticeSet(
      expected.map((row) => ({
        ...row,
        state: row.state === null ? null : stateName(row.state),
      })),
    );
    const { answer } = results[index];
    const got =
      answer &&
      noticeSet(answer.filter(({ review_reason }) => review_reason === null));
    if (JSON.stringify(got) === JSON.stringify(wanted)) exact++;
    else misses.push(miss("notices", name, wanted, got));
  });
  return { ...summary(results), exact };
}

function scoreWarnings(results: Timed<DisruptionRecord[]>[]) {
  const counts = {
    records: 0,
    accepted: 0,
    unknown_district: 0,
    quote_absent: 0,
    low_confidence: 0,
    no_district: 0,
  };
  for (const { answer } of results) {
    for (const { review_reason: reason } of answer ?? []) {
      counts.records++;
      if (reason === null) counts.accepted++;
      else if (reason?.startsWith("Unknown district"))
        counts.unknown_district++;
      else if (reason === "Quote absent from bulletin") counts.quote_absent++;
      else if (reason === "Confidence below bulletin threshold")
        counts.low_confidence++;
      else if (reason === "No district named") counts.no_district++;
    }
  }
  return { ...summary(results), ...counts };
}

export async function runModel(
  name: string,
  model: Model,
  cases: Cases,
  settings: Settings,
) {
  const replies: Timed<ClassifiedReply>[] = [];
  const notices: Timed<DisruptionRecord[]>[] = [];
  const warnings: Timed<DisruptionRecord[]>[] = [];
  await withConcurrency(
    [
      ...cases.replies.map(({ text }, index) => async () => {
        replies[index] = await timed(async () => {
          const result = await classifyReply(
            text,
            settings.reply_destination,
            model,
          );
          return result.reason === "model unavailable" ? null : result;
        });
      }),
      ...cases.notices.map(({ text }, index) => async () => {
        notices[index] = await timed(() =>
          readBulletin(
            { text, source: "evals", pasted_at: now().toISOString() },
            model,
          ),
        );
      }),
      ...cases.warnings.map(({ text, pasted_at }, index) => async () => {
        warnings[index] = await timed(() =>
          readBulletin(
            { text, source: settings.warnings.dataset, pasted_at },
            model,
          ),
        );
      }),
    ],
    settings.concurrency,
  );

  const misses: Miss[] = [];
  return {
    model: name,
    replies: scoreReplies(cases.replies, replies, misses),
    notices: scoreNotices(cases.notices, notices, misses),
    warnings: scoreWarnings(warnings),
    misses: misses.slice(0, 30),
  };
}
