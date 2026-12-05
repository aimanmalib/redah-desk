import aliases from "../../data/ref/padanan-daerah.json";
import population from "../../data/ref/penduduk-daerah-dosm-2026.json";
import postcodes from "../../data/ref/poskod-malaysia.json";
import registry from "../../data/ref/stesen-jps-datagovmy-2024-02.json";
import type { Address } from "../lib/types";

const normalize = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9]/g, "");

const stateAliases = new Map(Object.entries(aliases.registry_state));
const districtsByState = new Map<string, Map<string, string>>();
for (const { state, district } of registry) {
  const districts = districtsByState.get(state) ?? new Map<string, string>();
  districts.set(normalize(district), district);
  districtsByState.set(state, districts);
}

export function registryState(state: string): string {
  return stateAliases.get(state) ?? state.toUpperCase();
}

export function matchPopulationDistricts() {
  return population.rows.map((row) => {
    const state = registryState(row.state);
    const names = aliases.dosm_to_registry.find(
      (alias) =>
        registryState(alias.state) === state &&
        alias.dosm.some(
          (district) => normalize(district) === normalize(row.district),
        ),
    )?.registry ?? [row.district];
    const districts = names.flatMap((name) => {
      const canonical = districtsByState.get(state)?.get(normalize(name));
      return canonical === undefined ? [] : [canonical];
    });
    return { ...row, state, districts };
  });
}

const citiesByState = new Map(
  postcodes.state.map(({ name, city }) => [
    registryState(name),
    city.filter(({ postcode }) => postcode.length > 0),
  ]),
);

export function addressSampler() {
  let total = 0;
  const buckets = matchPopulationDistricts().map((row) => {
    total += row.population_thousands;
    return { ...row, upperBound: total };
  });
  return (random: () => number, line: string): Address => {
    const target = random() * total;
    const { state, districts } = buckets.find(
      ({ upperBound }) => target < upperBound,
    )!;
    const choices = districts.length
      ? districts
      : [...districtsByState.get(state)!.values()];
    const district = choices[Math.floor(random() * choices.length)];
    const cities = citiesByState.get(state)!;
    const matchingCity = cities.find(
      ({ name }) => normalize(name) === normalize(district),
    );
    const unmatchedCities = cities.filter(
      ({ name }) => !districtsByState.get(state)?.has(normalize(name)),
    );
    const fallbackCities = unmatchedCities.length ? unmatchedCities : cities;
    const city =
      matchingCity ??
      fallbackCities[Math.floor(random() * fallbackCities.length)];
    return {
      line,
      postcode: city.postcode[Math.floor(random() * city.postcode.length)],
      city: city.name,
      district,
      state,
    };
  };
}
