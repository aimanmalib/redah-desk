import { z } from "zod";
import type { DisruptionType } from "../lib/types";

const record = z
  .object({
    type: z.enum([
      "flood",
      "road_closure",
      "storm",
      "other",
    ] satisfies DisruptionType[]),
    level: z.enum(["watch", "warning", "danger"]),
    state: z.string().nullable(),
    district: z.string().nullable(),
    confidence: z.number().min(0).max(1),
    expires_at: z.string(),
  })
  .passthrough();

export const compileInput = z
  .object({
    bulletin: z.string().min(1),
    record: record.optional(),
    records: z.array(record).min(1).optional(),
    intent: z.string().optional(),
  })
  .transform(({ record, records, ...input }) => ({
    ...input,
    records: records ?? (record ? [record] : []),
  }))
  .refine(
    ({ records }) =>
      records.length > 0 &&
      records.every(({ type }) => type === records[0].type),
    "Supply records of one disruption type",
  );

export type CompileInput = z.output<typeof compileInput>;

export function playbookId(type: DisruptionType): string {
  return type.replaceAll("_", "-");
}

export function playbookPaths(id: string) {
  if (!/^[a-z][a-z0-9-]*$/.test(id)) throw new Error("Invalid playbook id");
  return [`src/playbooks/${id}.ts`, `tests/playbooks/${id}.test.ts`] as const;
}

const deskPayload = z.object({
  bulletin: z.string().optional(),
  record: record.optional(),
  records: z.array(record).min(1).optional(),
  intent: z.string().optional(),
});

export function deskCompileInput(body: unknown, db: import("../db").Db) {
  const parsed = deskPayload.safeParse(body);
  if (!parsed.success) return compileInput.safeParse(body);
  const records =
    parsed.data.records ?? (parsed.data.record ? [parsed.data.record] : []);
  let bulletin = parsed.data.bulletin;
  if (!bulletin && records.length) {
    const refs = z.array(z.string()).safeParse(records[0].source_refs);
    if (refs.success) {
      const signal = db.prepare(
        "SELECT raw FROM signals WHERE id = ? AND source = 'bulletin'",
      );
      for (const ref of refs.data) {
        const row = signal.get(ref) as { raw: string } | undefined;
        if (row) {
          bulletin = row.raw;
          break;
        }
      }
    }
    if (!bulletin && typeof records[0].quote === "string")
      bulletin = records[0].quote;
  }
  return compileInput.safeParse({ ...parsed.data, bulletin });
}
