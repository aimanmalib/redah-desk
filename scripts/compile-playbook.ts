import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { openDb } from "../src/db";
import { compileInput } from "../src/compiler/input";
import { compile } from "../src/compiler/run";

async function main() {
  const { values } = parseArgs({ options: { bulletin: { type: "string" } } });
  const file = values.bulletin;
  if (!file)
    throw new Error("Usage: npm run compile-playbook -- --bulletin <file>");
  const input = compileInput.parse({
    bulletin: readFileSync(file, "utf8"),
    records: JSON.parse(
      readFileSync(file.replace(/\.[^./\\]+$/, "") + ".records.json", "utf8"),
    ),
  });
  const db = openDb();
  try {
    const { run, branch } = await compile(db, input).completion;
    if (run.status === "failed") throw new Error(run.error ?? "Compile failed");
    const minutes = ((run.elapsed_ms ?? 0) / 60_000).toFixed(2);
    console.log(
      `GREEN ${run.id}: npm test ${run.tests_passed}/${run.tests_total}, ${minutes} minutes, ${branch?.message}`,
    );
  } finally {
    db.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
