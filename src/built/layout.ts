import type { Run } from "./runs";

function minutes(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

export function layoutRuns(
  runs: readonly Run[],
  width: number,
  height: number,
) {
  const timed = runs.map((run) => {
    const start = minutes(run.started);
    return {
      run,
      start,
      finish: Math.max(start, minutes(run.finished ?? run.started)),
    };
  });
  const ordered = timed.toSorted((a, b) => a.start - b.start);
  const lanes = new Map<string, { card: string; row: number }>();
  for (const { run } of ordered) {
    if (!lanes.has(run.lane))
      lanes.set(run.lane, { card: run.card, row: lanes.size });
  }

  const rows = Array.from(lanes, ([lane, { card }]) => ({ lane, card }));
  const rowHeight = Math.min(
    18,
    Math.max(10, height / Math.max(1, rows.length)),
  );
  const start = Math.floor((ordered[0]?.start ?? 0) / 60) * 60;
  const latest = timed.reduce((end, item) => Math.max(end, item.finish), start);
  const end = Math.ceil(latest / 30) * 30;
  const position = (minute: number) =>
    ((minute - start) * width) / Math.max(1, end - start);
  const ticks = rows.length
    ? Array.from({ length: Math.floor((end - start) / 60) + 1 }, (_, index) => {
        const minute = start + index * 60;
        return { minute, x: position(minute) };
      })
    : [];

  const bars = timed.map(({ run, start, finish }) => {
    const x = Math.min(position(start), Math.max(0, width - 3));
    return {
      run,
      row: lanes.get(run.lane)!.row,
      x,
      width: Math.max(3, position(finish) - position(start)),
    };
  });
  return { rows, rowHeight, axis: { start, end, ticks }, bars };
}
