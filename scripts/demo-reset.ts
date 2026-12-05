import { resetDemoFiles } from "../src/compiler/demo-files";
import { checkDemoState, resetDemoData } from "../src/compiler/demo-state";
import { openDb } from "../src/db";
import { resetTryVisitors } from "../src/public/visitors";

async function main() {
  process.env.REDAH_OFFLINE = "1";
  const db = openDb();
  try {
    await resetDemoFiles(db);
    await resetDemoData(db);
    console.log(`Removed ${resetTryVisitors(db)} try visitors.`);
    const {
      dangerDistricts,
      needsAction,
      needsActionDistricts,
      asked,
      held,
      redirected,
      escalated,
      watch,
    } = checkDemoState(db);
    console.log(
      `GREEN: districts at danger=${dangerDistricts}, districts needing action=${needsActionDistricts}, orders needing action=${needsAction}, asked=${asked}, held=${held}, redirected=${redirected}, escalated=${escalated}, watch-tagged=${watch}`,
    );
  } finally {
    db.close();
  }
}

main().catch((error: unknown) => {
  console.error(
    `RED: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exitCode = 1;
});
