import { z } from "zod";

const count = z.number().int().nonnegative().optional().catch(0).default(0);
const timing = z.object({
  cases: count,
  answered: count,
  median_ms: count,
  slowest_ms: count,
});
const modelNames = z.object({ normalise: z.string(), classify: z.string() });
const reportSchema = z.object({
  ran_at: z.iso.datetime({ offset: true }).optional().catch(undefined),
  fake: z.boolean().catch(false),
  timeout_ms: z.number().nonnegative().optional().catch(undefined),
  configured: modelNames.optional().catch(undefined),
  sets: z
    .object({ replies: count, notices: count, warnings: count })
    .prefault({}),
  warnings: z
    .object({
      dataset: z.string().optional().catch("").default(""),
      max_chars: count,
    })
    .prefault({}),
  models: z.array(
    z.object({
      model: z.string(),
      replies: timing.extend({ intent: count }).prefault({}),
      notices: timing.extend({ exact: count }).prefault({}),
      warnings: timing.extend({ accepted: count, records: count }).prefault({}),
      misses: z
        .array(
          z.object({ case: z.string(), expected: z.string(), got: z.string() }),
        )
        .catch([]),
    }),
  ),
});

export type EvalReport = z.infer<typeof reportSchema>;

export function parseReport(text: string): EvalReport | null {
  try {
    const parsed = reportSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function countAndTime(n: number, total: number, set: z.infer<typeof timing>) {
  return {
    n,
    total,
    median: (set.median_ms / 1000).toFixed(1),
    slowest: (set.slowest_ms / 1000).toFixed(1),
  };
}

export function reportRows(
  report: EvalReport,
  current: z.infer<typeof modelNames>,
) {
  return report.models.map(({ model, replies, notices, warnings, misses }) => {
    const sets = [replies, notices, warnings];
    return {
      model,
      in_use: model === current.normalise || model === current.classify,
      warnings_run: report.sets.warnings > 0,
      replies: countAndTime(replies.intent, replies.cases, replies),
      notices: countAndTime(notices.exact, notices.cases, notices),
      warnings: countAndTime(warnings.accepted, warnings.records, warnings),
      calls: sets.reduce((sum, set) => sum + set.cases, 0),
      unanswered: sets.reduce((sum, set) => sum + set.cases - set.answered, 0),
      misses,
    };
  });
}
