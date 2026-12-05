import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const compilerConfig = z.object({
  rehearsal: z
    .object({ branch: z.string(), pr: z.number().int().positive() })
    .nullable(),
  open_pr: z.boolean(),
  compile_timeout_s: z.number().positive(),
  read_only: z.array(z.string()),
  policy_intents: z.record(z.string(), z.string()),
});

export function readCompilerConfig(root: string) {
  return compilerConfig.parse(
    JSON.parse(readFileSync(join(root, "config/compiler.json"), "utf8")),
  );
}
