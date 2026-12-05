import registry from "../../data/ref/stesen-jps-datagovmy-2024-02.json";
import aliases from "../../data/ref/padanan-daerah.json";

export function nameKey(value: string): string {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

const states = new Map(
  Object.entries(aliases.registry_state).map(([name, state]) => [
    nameKey(name),
    state,
  ]),
);
const metNames = new Map(
  Object.entries(aliases.met_to_registry)
    .filter(([name]) => name !== "_about")
    .map(([name, district]) => [nameKey(name), district]),
);

export function stateName(name: string): string {
  return states.get(nameKey(name)) ?? name.trim().toUpperCase();
}

const districts = new Map<string, Map<string, string>>();
for (const { state, district } of registry) {
  if (!district) continue;
  const byName = districts.get(state) ?? new Map<string, string>();
  byName.set(nameKey(district), district);
  districts.set(state, byName);
}

export function districtsInState(state: string): string[] {
  return [...(districts.get(stateName(state))?.values() ?? [])];
}

export function matchDistrict(
  state: string,
  name: string,
  source?: "met" | "jkm",
): string | null {
  const canonical = stateName(state);
  const key = nameKey(name);
  const jkmName =
    source === "jkm"
      ? aliases.jkm_to_registry.find(
          (row) =>
            stateName(row.state) === canonical && nameKey(row.jkm) === key,
        )?.registry
      : undefined;
  const alias = source === "met" ? metNames.get(key) : jkmName;
  return districts.get(canonical)?.get(alias ? nameKey(alias) : key) ?? null;
}
