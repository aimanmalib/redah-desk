import sources from "../../config/sources.json";
import { parseJkm } from "../signals/jkm";

type TodayResult =
  | { status: "unreachable" }
  | {
      status: "ok";
      centres: number;
      districts: number;
      people: number;
      updatedAt: string;
      others: { type: string; districts: number }[];
    };

type TodayDeps = { fetch: typeof fetch; now: () => number };
export type TodaySettings = {
  enabled: boolean;
  cache_minutes: number;
  timeout_ms: number;
};

const unreachable = { status: "unreachable" } as const;
const minuteMs = 60_000;
const cache = new WeakMap<
  TodayDeps,
  { result: Promise<TodayResult>; expires: number }
>();

function summarize(html: string): TodayResult {
  const { rows, reading_at: updatedAt } = parseJkm(html);
  let centres = 0;
  let districts = 0;
  let people = 0;
  const otherTypes = new Map<string, { type: string; districts: number }>();
  for (const row of rows) {
    const type = row.disaster.toLowerCase();
    if (type === "banjir") {
      centres += row.centres;
      people += row.evacuees ?? 0;
      districts += 1;
    } else if (type && type !== "jumlah") {
      const other = otherTypes.get(type);
      if (other) other.districts += 1;
      else otherTypes.set(type, { type: row.disaster, districts: 1 });
    }
  }
  return {
    status: "ok",
    centres,
    districts,
    people,
    updatedAt,
    others: [...otherTypes.values()],
  };
}

async function fetchToday(
  deps: TodayDeps,
  timeoutMs: number,
): Promise<TodayResult> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<TodayResult>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(unreachable);
    }, timeoutMs);
  });
  try {
    const request = async () => {
      const response = await deps.fetch(sources.jkm_pps_url, {
        cache: "no-store",
        headers: { "User-Agent": sources.user_agent },
        signal: controller.signal,
      });
      return response.status === 200
        ? summarize(await response.text())
        : unreachable;
    };
    return await Promise.race([request(), timeout]);
  } catch {
    return unreachable;
  } finally {
    clearTimeout(timer);
  }
}

export function readToday(
  deps: TodayDeps,
  settings: TodaySettings,
): Promise<TodayResult> {
  const cached = cache.get(deps);
  if (cached && deps.now() < cached.expires) return cached.result;

  const entry = {
    expires: Infinity,
    result: fetchToday(deps, settings.timeout_ms).then((result) => {
      entry.expires =
        deps.now() +
        minuteMs * (result.status === "ok" ? settings.cache_minutes : 1);
      return result;
    }),
  };
  cache.set(deps, entry);
  return entry.result;
}
