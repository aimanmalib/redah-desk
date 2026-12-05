import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";
import type { ListedPlaybook } from "../playbooks/registry";
import type { decideOrders, summarize } from "./loop";

const exec = promisify(execFile);

export type EngineReport = ReturnType<typeof summarize> & {
  replannedOrderIds: string[];
  decisions: Awaited<ReturnType<typeof decideOrders>>;
};

async function execute<T>(args: readonly string[]): Promise<T> {
  const { stdout } = await exec(
    process.execPath,
    [
      "--env-file-if-exists=.env",
      join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs"),
      join(process.cwd(), "scripts", "engine.ts"),
      ...args,
    ],
    { maxBuffer: 16 * 1024 * 1024 },
  );
  return JSON.parse(stdout) as T;
}

export function engineInChild(args: readonly string[]): Promise<EngineReport> {
  return execute<EngineReport>(args);
}

export function listPlaybooks(): Promise<ListedPlaybook[]> {
  return execute<ListedPlaybook[]>(["list"]);
}
