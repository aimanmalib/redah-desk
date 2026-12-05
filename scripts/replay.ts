import { parseArgs } from "node:util";
import clock from "../config/clock.json";
import config from "../config/sim.json";
import {
  loadLabels,
  loadScenario,
  replayPath,
  writeHours,
  writeJson,
} from "../src/replay/files";
import { buildHours } from "../src/replay/hours";
import { policies } from "../src/replay/metrics";
import { runScenario } from "../src/replay/runner";

async function main() {
  const { values } = parseArgs({
    options: {
      scenario: { type: "string", default: config.scenario },
      policy: { type: "string" },
      all: { type: "boolean" },
      hours: { type: "boolean" },
    },
  });
  if (
    [values.hours, values.all, values.policy !== undefined].filter(Boolean)
      .length !== 1 ||
    (values.policy !== undefined &&
      !policies.some((policy) => policy === values.policy))
  ) {
    throw new Error(
      "Use --scenario <name> with one of --hours, --all or --policy <agent|deliver_anyway|hold_all>",
    );
  }

  const scenario = await loadScenario(values.scenario);
  if (values.hours) {
    const entries = await buildHours(scenario, clock.demo_now);
    const path = replayPath(values.scenario, "hours");
    await writeHours(path, entries);
    console.log(`Wrote ${entries.length} replay hours to ${path}`);
    return;
  }

  const summaries = await runScenario(scenario, {
    labels: await loadLabels(values.scenario),
  });
  const selected = summaries.filter(
    ({ policy }) => values.all || policy === values.policy,
  );
  await Promise.all(
    selected.map((summary) =>
      writeJson(replayPath(values.scenario, summary.policy), summary),
    ),
  );
  console.table(
    Object.fromEntries(
      selected.map(({ policy, coverage, ...metrics }) => [
        policy,
        {
          ...metrics,
          ...(coverage && {
            labelled: coverage.labelled,
            gauges: coverage.gauges,
            warnings: coverage.warnings,
            relief_centres: coverage.relief_centres,
          }),
        },
      ]),
    ),
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
