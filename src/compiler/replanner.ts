import { join } from "node:path";
import { engineInChild } from "../engine/child";
import { runAcceptance, type Replanner } from "./approvals";
import { command } from "./commands";

export function createReplanner(
  enable: Replanner["setEnabled"],
  engine = engineInChild,
): Replanner {
  return {
    accept: runAcceptance,
    setEnabled: enable,
    async replan(orderIds) {
      if (!orderIds.length) {
        return {
          replanned_order_ids: [],
          replanned_count: 0,
          promise_moved_count: 0,
        };
      }
      const report = await engine(["decide", ...orderIds]);
      return {
        replanned_order_ids: report.replannedOrderIds,
        replanned_count: report.replanned,
        promise_moved_count: report.promiseMoved,
      };
    },
  };
}

export const engineReplanner = createReplanner(async (id, on) => {
  const root = process.cwd();
  const result = await command(root, process.execPath, [
    "--env-file-if-exists=.env",
    "--import",
    "tsx",
    join(root, "src/compiler/enable-cli.ts"),
    id,
    String(on),
  ]);
  if (!result.ok) throw new Error(result.output.trim());
});
