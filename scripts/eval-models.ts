import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import settings from "../config/evals.json";
import { noticeCases, replyCases, warningCases } from "../src/evals/cases";
import { runModel } from "../src/evals/run";
import { getModel, openAIModelFor } from "../src/lib/model";

async function main() {
  const fake = process.env.REDAH_FAKE_MODEL === "1";
  if (!fake && !process.env.OPENAI_API_KEY) {
    console.error("OPENAI_API_KEY is not set");
    process.exitCode = 1;
    return;
  }
  const ran_at = new Date().toISOString();
  const { values } = parseArgs({
    options: {
      models: { type: "string" },
      warnings: { type: "string" },
      out: { type: "string", default: "data/evals.json" },
    },
  });
  const names = fake
    ? ["recorded answers"]
    : (values.models
        ?.split(",")
        .map((name) => name.trim())
        .filter(Boolean) ?? settings.candidates);
  const { normalise, classify, model_timeout_ms } = JSON.parse(
    readFileSync("config/models.json", "utf8"),
  );
  const cases = {
    replies: replyCases(),
    notices: noticeCases(),
    warnings: values.warnings
      ? warningCases(readFileSync(values.warnings, "utf8"), settings.warnings)
      : [],
  };
  const models = [];
  for (const name of names) {
    const model = fake
      ? getModel()
      : openAIModelFor({ normalise: name, classify: name });
    const result = await runModel(name, model, cases, settings);
    models.push(result);
    for (const set of ["replies", "notices", "warnings"] as const) {
      console.log(`${name} | ${set} | ${JSON.stringify(result[set])}`);
    }
  }
  writeFileSync(
    values.out,
    JSON.stringify(
      {
        ran_at,
        fake,
        timeout_ms: model_timeout_ms,
        configured: { normalise, classify },
        sets: {
          replies: cases.replies.length,
          notices: cases.notices.length,
          warnings: cases.warnings.length,
        },
        warnings: {
          dataset: settings.warnings.dataset,
          max_chars: settings.warnings.max_chars,
        },
        models,
      },
      null,
      2,
    ) + "\n",
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
