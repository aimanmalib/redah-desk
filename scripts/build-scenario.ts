import { buildScenario } from "../src/replay/build-scenario";
import { localDate } from "../src/engine/calendar";
import { scenarioPath, writeScenario } from "../src/replay/files";

async function main() {
  const scenario = await buildScenario(
    process.argv.length > 2 ? process.argv.slice(2) : undefined,
  );
  const date = localDate(Date.parse(scenario.timeline[0].at));
  const path = scenarioPath(`window-${date}`);
  await writeScenario(path, scenario);
  console.log(`Wrote ${scenario.timeline.length} recorded hours to ${path}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
