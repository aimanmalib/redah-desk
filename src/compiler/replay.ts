import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { readCompilerConfig } from "./config";
import type { Db } from "../db";
import { command } from "./commands";
import { register, restore, snapshot } from "./files";
import { compileInput, playbookId, playbookPaths } from "./input";
import { beginCompile } from "./run";
import { getRun } from "./store";

interface Rehearsal {
  branch: string;
  pr: number;
}

export async function replayCompile(
  db: Db,
  root = process.cwd(),
  rehearsal: Rehearsal | null = readCompilerConfig(root).rehearsal,
) {
  if (
    !rehearsal ||
    !/^(?:[\w.-]+\/)*[\w.-]+$/.test(rehearsal.branch) ||
    rehearsal.branch.startsWith("-") ||
    !Number.isSafeInteger(rehearsal.pr) ||
    rehearsal.pr < 1
  ) {
    throw new Error("The 15:00 rehearsal branch and PR number are required");
  }
  const id = "road-closure";
  const paths = playbookPaths(id);
  const fixture = join(root, "data/fixtures/bulletin-landslide");
  const input = compileInput.parse({
    bulletin: readFileSync(fixture + ".txt", "utf8"),
    records: JSON.parse(readFileSync(fixture + ".records.json", "utf8")),
  });
  const run = beginCompile(db, input, root);
  let before: ReturnType<typeof snapshot> | undefined;
  try {
    run.log.add(
      "replay",
      `Replayed from the rehearsal run, PR #${rehearsal.pr}`,
    );
    before = snapshot(root);
    const files = await Promise.all(
      paths.map(async (path) => {
        const ref = `${rehearsal.branch}:${path}`;
        const local = await command(root, "git", ["show", ref]);
        const result = local.ok
          ? local
          : await command(root, "git", ["show", `origin/${ref}`]);
        if (!result.ok) throw new Error(`Rehearsal file unavailable: ${path}`);
        return result.stdout;
      }),
    );
    for (const [index, path] of paths.entries()) {
      const target = join(/*turbopackIgnore: true*/ root, path);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, files[index], { flag: "wx" });
    }
    register(root, playbookId(input.records[0].type), input);
    run.log.add("registry", `${id} registered (disabled)`);
    run.finish([...paths]);
  } catch (error) {
    let message = String(error);
    try {
      if (before) restore(root, before, snapshot(root));
    } catch (restoreError) {
      message += `; restore failed: ${String(restoreError)}`;
    }
    run.log.add("replay", message, "failed");
    run.finish([], undefined, message);
  }
  return getRun(db, run.id)!;
}
