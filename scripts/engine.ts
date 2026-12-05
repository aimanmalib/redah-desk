import { openDb } from "../src/db";
import { decideOrders, summarize } from "../src/engine/loop";
import { listPlaybooks } from "../src/playbooks/registry";

async function main() {
  const [command, ...ids] = process.argv.slice(2);
  if (command === "list" && ids.length === 0) {
    console.log(JSON.stringify(await listPlaybooks()));
    return;
  }
  if (!(
    (command === "loop" && ids.length === 0) ||
    (command === "decide" && ids.length > 0)
  )) {
    throw new Error(
      "Usage: npm run engine -- loop | decide <orderId> [<orderId> ...]",
    );
  }
  const db = openDb();
  try {
    const results = await decideOrders(db, command === "loop" ? null : ids);
    console.log(
      JSON.stringify({
        ...summarize(results),
        replannedOrderIds: results.map(({ orderId }) => orderId),
        decisions: command === "decide" ? results : [],
      }),
    );
  } finally {
    db.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
