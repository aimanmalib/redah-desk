import config from "../../config/sim.json";
import { seedOrders } from "../orders/seed";
import { writeJson } from "./files";
import { runPolicies } from "./runner";
import type { Scenario } from "./scenario";

export interface SensitivityResult {
  factor: number;
  agent_failed: number;
  deliver_anyway_failed: number;
  avoided: number;
}

export function scaleFailureRates(courier: typeof config, factor: number) {
  const { danger, warning, normal } = courier.failure_probability;
  return {
    ...courier,
    failure_probability: {
      danger: Math.min(1, danger * factor),
      warning: Math.min(1, warning * factor),
      normal: Math.min(1, normal * factor),
    },
  };
}

export async function writeSensitivity(
  path: string,
  scenario: Scenario,
  seed = seedOrders,
): Promise<SensitivityResult[]> {
  const results: SensitivityResult[] = [];
  for (const factor of config.sensitivity_factors) {
    const [agent, deliver] = await runPolicies(
      scenario,
      ["agent", "deliver_anyway"],
      {
        courier: scaleFailureRates(config, factor),
        seed,
      },
    );
    results.push({
      factor,
      agent_failed: agent.failed_attempts,
      deliver_anyway_failed: deliver.failed_attempts,
      avoided: deliver.failed_attempts - agent.failed_attempts,
    });
  }
  await writeJson(path, results);
  return results;
}
