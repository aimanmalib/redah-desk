import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { writeDataset } from "../src/dataset/output";
import { readSnapshot } from "../src/dataset/snapshot";
import { malaysiaTime } from "../src/dataset/time";

async function main() {
  const { values } = parseArgs({
    options: {
      snapshot: { type: "string" },
      out: { type: "string" },
      until: { type: "string" },
    },
  });
  if (!values.snapshot || !values.out) {
    throw new Error(
      "Usage: npx tsx scripts/export-dataset.ts --snapshot <dir> --out <dir> [--until <YYYY-MM-DDTHH:MM>]",
    );
  }
  const until =
    values.until === undefined ? Infinity : malaysiaTime(values.until);
  if (Number.isNaN(until))
    throw new Error(
      "--until must be a Malaysia time in YYYY-MM-DDTHH:MM format",
    );
  const snapshot = readSnapshot(values.snapshot, until);
  writeDataset(
    values.out,
    snapshot,
    resolve(__dirname, "../data/dataset/card.template.md"),
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
