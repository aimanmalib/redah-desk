import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";

const time = z.string().regex(/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/);
const runSchema = z.object({
  lane: z.string(),
  card: z.string(),
  attempt: z.number(),
  started: time,
  finished: time.nullable(),
  result: z.enum(["passed", "sent_back", "waited"]),
  tokens: z.number().nullable(),
});
const compileSchema = z.object({
  started: time,
  seconds: z.number(),
  tests: z.string().nullable(),
});
const total = z.number().nullable().catch(null);
const totalsSchema = z.object({
  cards: total,
  runs: total,
  sent_back: total,
  merges: total,
  tests: total,
  tokens: total,
});
const logSchema = z.object({
  date: z.string().catch(""),
  runs: z.array(z.unknown()),
  compiles: z.array(z.unknown()).catch([]),
  totals: totalsSchema.catch(() => totalsSchema.parse({})),
});

export type Run = z.infer<typeof runSchema>;

function validRows<T>(schema: z.ZodType<T>, rows: unknown[]) {
  return rows.flatMap((row) => {
    const parsed = schema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
}

export async function loadRuns(
  path = join(process.cwd(), "data", "codex-runs.json"),
) {
  let value: unknown;
  try {
    value = JSON.parse(
      await readFile(/* turbopackIgnore: true */ path, "utf8"),
    );
  } catch {
    return null;
  }

  const parsed = logSchema.safeParse(value);
  if (!parsed.success) return null;
  const { date, runs, compiles, totals } = parsed.data;
  const validRuns = validRows(runSchema, runs);
  if (!validRuns.length) return null;
  return {
    date,
    runs: validRuns,
    compiles: validRows(compileSchema, compiles),
    totals,
  };
}
