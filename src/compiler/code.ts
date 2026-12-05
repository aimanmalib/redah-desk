import { readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import type { CompileRun } from "../lib/types";
import { playbookPaths } from "./input";

export function readRunCode(
  run: CompileRun,
  path: string | null,
  root = process.cwd(),
) {
  const paths = playbookPaths(run.playbook_id);
  if (path !== null && !paths.some((file) => file === path))
    throw new Error("Path refused");
  const checkout = realpathSync(/*turbopackIgnore: true*/ root);
  return paths
    .filter(
      (file) =>
        (path === null || path === file) && run.files_changed.includes(file),
    )
    .map((path) => {
      const file = join(checkout, path);
      if (realpathSync(file) !== file) throw new Error("Path refused");
      return { path, content: readFileSync(file, "utf8") };
    });
}
