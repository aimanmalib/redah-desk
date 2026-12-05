import { openDb } from "../src/db";
import { mode } from "../src/lib/clock";
import { pollSignals } from "../src/signals/poll";

async function main() {
  const db = openDb();
  try {
    const count = await pollSignals(db);
    console.log(
      `Polled ${mode()} sources. Disruption records created: ${count}`,
    );
  } finally {
    db.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
