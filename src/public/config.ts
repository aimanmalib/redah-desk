import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";

const schema = z.object({
  orders: z.array(z.string().min(1)),
  call: z.boolean(),
  max_calls_per_hour: z.number().int().nonnegative(),
  max_visitors: z.number().int().nonnegative(),
  landing: z.boolean(),
  url_file: z.string().min(1),
});

export type PublicConfig = z.infer<typeof schema>;

export function readPublicConfig(): PublicConfig {
  return schema.parse(
    JSON.parse(readFileSync(resolve("config/public.json"), "utf8")),
  );
}
