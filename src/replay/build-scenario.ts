import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { defaultSeed } from "../orders/seed";
import sources from "../../config/sources.json";
import { deriveJps, deriveMet } from "../signals/derive";
import { deriveJkm, parseJkm } from "../signals/jkm";
import { jpsUrl, parseJps } from "../signals/jps";
import { parseMet } from "../signals/met";
import { signalId } from "../signals/source";
import { activeAt, type Scenario } from "./scenario";

const hourName = /^\d{4}-\d{2}-\d{2}T\d{4}$/;
type GaugeSnapshot = {
  raw: string;
  readings: ReturnType<typeof parseJps>;
};

async function gaugeRecords(
  root: string,
  hour: string,
  at: Date,
  snapshots: Map<string, GaugeSnapshot>,
) {
  const directory = join(root, hour);
  const files = new Set(await readdir(directory));
  return (
    await Promise.all(
      sources.state_codes.map(async (state) => {
        const file = `jps-${state}.html`;
        const missing = !files.has(file);
        if (!missing) {
          const raw = await readFile(join(directory, file), "utf8");
          snapshots.set(state, { raw, readings: parseJps(raw, state) });
        }
        const snapshot = snapshots.get(state);
        if (!snapshot) return [];
        return deriveJps(
          snapshot.readings,
          signalId("recorded", jpsUrl(state), snapshot.raw),
          at,
          missing,
        );
      }),
    )
  ).flat();
}

export async function buildScenario(
  hours?: readonly string[],
  fixtures = join(process.cwd(), "data", "fixtures"),
): Promise<Scenario> {
  const root = join(fixtures, "jps");
  const entries =
    hours ?? (await readdir(root)).filter((name) => hourName.test(name));
  const [met, jkm] = await Promise.all([
    readFile(join(fixtures, "met-warning.json"), "utf8"),
    readFile(join(fixtures, "jkm-pps-2026-11-17.html"), "utf8"),
  ]);
  const other = [
    ...deriveMet(
      parseMet(met),
      signalId("recorded", sources.met_warning_url, met),
    ),
    ...deriveJkm(parseJkm(jkm), signalId("recorded", sources.jkm_pps_url, jkm)),
  ];
  const snapshots = new Map<string, GaugeSnapshot>();
  const timeline: Scenario["timeline"] = [];
  for (const hour of [...new Set(entries)].sort()) {
    if (!hourName.test(hour)) throw new Error(`Invalid fixture hour: ${hour}`);
    const at = new Date(`${hour.slice(0, -2)}:${hour.slice(-2)}:00Z`);
    timeline.push({
      at: at.toISOString(),
      records: [
        ...(await gaugeRecords(root, hour, at, snapshots)),
        ...activeAt(other, at.toISOString()),
      ],
    });
  }
  if (!timeline.length) throw new Error("No recorded JPS hours found");
  return { seed: defaultSeed, timeline };
}
