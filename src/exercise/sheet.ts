import type { HourEntry } from "../lib/types";

type District = HourEntry["districts"][number];
type Inject = District & { cleared: boolean };
type Quiet = { from: string; to: string };

interface Step {
  at: string;
  inject: Inject[];
  response: {
    asked: number;
    held: number;
    redirected: number;
    escalated: number;
  };
  total: number;
  delta: number | null;
  quiet: Quiet | null;
}

function activeDistricts(hour: HourEntry) {
  return new Map(
    hour.districts
      .filter(({ level }) => level === "warning" || level === "danger")
      .map((district) => [`${district.state}/${district.district}`, district]),
  );
}

function changes(
  previous: Map<string, District>,
  current: Map<string, District>,
) {
  const inject: Inject[] = [];
  for (const [key, district] of current) {
    if (previous.get(key)?.level !== district.level) {
      inject.push({ ...district, cleared: false });
    }
  }
  for (const [key, district] of previous) {
    if (!current.has(key)) inject.push({ ...district, cleared: true });
  }
  return inject;
}

function quietRange(hours: string[]): Quiet | null {
  const from = hours[0];
  const to = hours.at(-1);
  return from && to ? { from, to } : null;
}

export function buildSheet(hours: HourEntry[]) {
  const steps: Step[] = [];
  let districts = new Map<string, District>();
  let quietHours: string[] = [];
  for (const hour of hours) {
    const current = activeDistricts(hour);
    const inject = changes(districts, current);
    districts = current;
    if (steps.length && !inject.length) {
      quietHours.push(hour.at);
      continue;
    }
    const {
      awaiting_buyer: asked,
      held,
      redirected,
      escalated,
      needs_action: total,
    } = hour.totals;
    const previous = steps.at(-1);
    steps.push({
      at: hour.at,
      inject,
      response: { asked, held, redirected, escalated },
      total,
      delta: previous ? total - previous.total : null,
      quiet: quietRange(quietHours),
    });
    quietHours = [];
  }

  const sources = [...districts.values()].map(
    ({ evidence }) => evidence?.source,
  );
  return {
    steps,
    summary: {
      districts: districts.size,
      parcels: hours.at(-1)?.totals.needs_action ?? 0,
      gauges: sources.filter((source) => source === "jps").length,
      centres: sources.filter((source) => source === "jkm").length,
      warnings: sources.filter((source) => source === "met").length,
    },
  };
}
