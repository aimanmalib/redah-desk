import { timeouts } from "../src/chat/thread";
import { openDb } from "../src/db";
import { runLoop, summarize } from "../src/engine/loop";
import { mode } from "../src/lib/clock";
import { pollSignals } from "../src/signals/poll";

async function main() {
  const db = openDb();
  try {
    const count = await pollSignals(db);
    console.log(
      `Polled ${mode()} sources. Disruption records created: ${count}`,
    );
    const timedOut = summarize(await timeouts(db));
    const { replanned, promiseMoved, escalated } = await runLoop(db);
    console.log(
      `Orders replanned: ${replanned + timedOut.replanned}. Promise dates moved: ${promiseMoved + timedOut.promiseMoved}. Escalated: ${escalated + timedOut.escalated}.`,
    );
  } finally {
    db.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
