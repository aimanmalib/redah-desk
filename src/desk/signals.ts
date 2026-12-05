import type { Signal } from "../lib/types";

export type DeskSignal = Signal & { district?: string | null };

const pageSize = 8;

export function signalPage(signals: DeskSignal[], requestedPage?: string) {
  const newest = signals
    .map((signal) => ({
      signal,
      time: Date.parse(signal.reading_at ?? signal.fetched_at),
    }))
    .sort((a, b) => b.time - a.time);
  const pairs = new Set<string>();
  const unique = newest.flatMap(({ signal }) => {
    const pair = JSON.stringify([
      signal.source,
      signal.state?.toLowerCase(),
      signal.district?.toLowerCase() || signal.id,
    ]);
    if (pairs.has(pair)) return [];
    pairs.add(pair);
    return [signal];
  });
  const requested = Number(requestedPage);
  const page = Number.isSafeInteger(requested) && requested > 0 ? requested : 1;
  const limit = page * pageSize;
  return {
    rows: unique.slice(0, limit),
    next: unique.length > limit ? String(page + 1) : undefined,
  };
}
