import { z } from "zod";
import type { DisruptionRecord } from "../lib/types";

const timestamp = z.iso.datetime({ offset: true });

const disruptionSchema = z
  .looseObject({
    id: z.string().min(1),
    type: z.enum(["flood", "road_closure", "storm", "other"]),
    level: z.enum(["watch", "warning", "danger"]),
    state: z.string().min(1).nullable(),
    district: z.string().min(1).nullable(),
    source_refs: z.array(z.string()),
    confidence: z.number().min(0).max(1),
    starts_at: timestamp,
    expires_at: timestamp,
    summary_ms: z.string().min(1),
    summary_en: z.string().min(1),
    created_by: z.string().min(1),
  })
  .refine(
    ({ starts_at, expires_at }) =>
      Date.parse(starts_at) < Date.parse(expires_at),
    {
      message: "A disruption must expire after it starts",
      path: ["expires_at"],
    },
  ) satisfies z.ZodType<DisruptionRecord>;

export const scenarioSchema = z
  .object({
    seed: z
      .number()
      .int()
      .min(0)
      .max(2 ** 32 - 1),
    timeline: z
      .array(
        z.object({
          at: timestamp,
          records: z.array(disruptionSchema),
        }),
      )
      .min(1),
  })
  .refine(
    ({ timeline }) =>
      timeline
        .slice(1)
        .every(
          ({ at }, index) => Date.parse(at) > Date.parse(timeline[index].at),
        ),
    { message: "Timeline timestamps must increase", path: ["timeline"] },
  );
